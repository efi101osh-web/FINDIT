// The whole dashboard, driven like a person would use it, against a pretend backend.
import { beforeEach, describe, expect, it, vi } from 'vitest';
// Load the tools that draw a screen and click on it.
import { render, screen, waitFor, within } from '@testing-library/react';
// Load the tool that clicks and types like a person.
import userEvent from '@testing-library/user-event';
// Load the pretend backend.
import { createFakeBackend, PASSWORD } from './fakeApi';
// Load the dashboard and the token storage.
import App from '../src/App';
// Load the token storage.
import { tokenStore } from '../src/api/client';

// Chart.js needs a real drawing surface, which the pretend browser does not have, so use a stand-in.
vi.mock('chart.js/auto', () => ({ default: class { destroy() {} } }));

// The pretend backend for the current test.
let backend;

// Start every test with fresh data and a fresh stand-in for fetch.
beforeEach(() => {
  // New pretend data.
  backend = createFakeBackend();
  // Make the dashboard use it.
  vi.stubGlobal('fetch', backend.fetchStub);
});

// Sign in through the form as the named person and wait for the dashboard.
async function signInAs(user, email) {
  // Open the dashboard.
  render(<App />);
  // Fill in the form.
  await user.type(await screen.findByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Password'), PASSWORD);
  // Press the button.
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}
// Sign in as the administrator and wait for the menu.
async function openDashboard(user) {
  // Sign in.
  await signInAs(user, 'ada@example.com');
  // The menu only appears once the person is in.
  await screen.findByRole('navigation', { name: 'Main' });
}
// Open one of the three screens from the menu.
const goTo = (user, name) => user.click(screen.getByRole('button', { name }));
// The requests of one kind that were sent.
const sent = (method, path) => backend.calls.filter((call) => call.method === method && call.path === path);

// Tests for signing in and out.
describe('signing in', () => {
  // The first thing anyone sees.
  it('shows the sign-in form first', async () => {
    // Open the dashboard with no saved login.
    render(<App />);
    // The form is there, and nothing else.
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    // No menu.
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  // Wrong details.
  it('shows the server message for a wrong password and saves nothing', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Open the dashboard and type a wrong password.
    render(<App />);
    await user.type(await screen.findByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'WrongPassword1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    // The server's message is shown.
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password.');
    // No login is saved.
    expect(tokenStore.get()).toBeNull();
  });

  // Only administrators get in.
  it('refuses an ordinary user and does not keep their login', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Try to sign in as an ordinary user.
    await signInAs(user, 'amina@example.com');
    // A clear message.
    expect(await screen.findByRole('alert')).toHaveTextContent('not an administrator');
    // Still on the sign-in form.
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    // Nothing was saved.
    expect(tokenStore.get()).toBeNull();
  });

  // A suspended administrator is told the server's reason.
  it('shows the suspended message from the server', async () => {
    // Suspend the administrator first.
    backend.users[0].accountStatus = 'SUSPENDED';
    // A person at the keyboard.
    const user = userEvent.setup();
    // Try to sign in.
    await signInAs(user, 'ada@example.com');
    // The server's message is shown.
    expect(await screen.findByRole('alert')).toHaveTextContent('suspended');
  });

  // Signing in and out.
  it('signs an administrator in, keeps the login for the tab, and signs out', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in.
    await openDashboard(user);
    // The login is kept for this tab.
    expect(tokenStore.get()).toBe('token-u1');
    // Their name is shown in the menu.
    expect(screen.getByText('Ada Admin')).toBeInTheDocument();
    // Sign out.
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    // Back on the form, with the login forgotten.
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(tokenStore.get()).toBeNull();
  });

  // Reloading the page.
  it('restores a saved administrator login when the page opens', async () => {
    // A login saved by an earlier visit.
    tokenStore.set('token-u1');
    // Open the dashboard.
    render(<App />);
    // Straight to the dashboard, with no form.
    expect(await screen.findByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
  });

  // A saved login that no longer works.
  it('shows the sign-in form when the saved login is no longer valid', async () => {
    // A token the server does not know.
    tokenStore.set('token-nobody');
    // Open the dashboard.
    render(<App />);
    // Back to the form, and the bad token is forgotten.
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(tokenStore.get()).toBeNull();
  });

  // A saved login that belongs to an ordinary user.
  it('does not restore a saved login that belongs to an ordinary user', async () => {
    // A token for an ordinary user.
    tokenStore.set('token-u2');
    // Open the dashboard.
    render(<App />);
    // The form is shown and the token is dropped.
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(tokenStore.get()).toBeNull();
  });

  // The server stops accepting the login while the person is working.
  it('signs the person out when the server says the login has expired', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in.
    await openDashboard(user);
    // The server forgets the token (for example it expired): make the administrator unknown.
    backend.users[0].id = 'gone';
    // Open another screen, which asks the server.
    await goTo(user, 'Users');
    // The person is back on the sign-in form.
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });
});

// Tests for the Overview.
describe('overview', () => {
  // The numbers and the newest reports.
  it('shows the numbers and the newest reports', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in.
    await openDashboard(user);
    // The headline numbers, found by their labels.
    const accounts = (await screen.findByText('Accounts')).closest('.card');
    expect(within(accounts).getByText('4')).toBeInTheDocument();
    expect(within(accounts).getByText('3 active')).toBeInTheDocument();
    expect(within(screen.getByText('Suspended accounts').closest('.card')).getByText('1')).toBeInTheDocument();
    // Two lost reports (one closed) and one found.
    const lost = screen.getByText('Active lost reports').closest('.card');
    expect(within(lost).getByText('1')).toBeInTheDocument();
    expect(within(lost).getByText('2 in total')).toBeInTheDocument();
    // The newest reports are listed with the writer's name and a place name.
    expect(await screen.findByRole('button', { name: 'Black headphones' })).toBeInTheDocument();
    expect(screen.getAllByText('Library').length).toBeGreaterThan(0);
    // The charts are described for screen readers.
    expect(screen.getByRole('img', { name: /Reports in total: 2 lost and 1 found/ })).toBeInTheDocument();
    // The calculator is now under verification because two people claimed it.
    expect(screen.getByRole('img', { name: /Open 1, .*Under verification 1, .*Closed 1/ })).toBeInTheDocument();
  });

  // The read-only table has no action buttons.
  it('has no close or reopen buttons on the overview', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in.
    await openDashboard(user);
    // Wait for the table.
    await screen.findByRole('button', { name: 'Black headphones' });
    // No actions here.
    expect(screen.queryByRole('button', { name: /^Close / })).not.toBeInTheDocument();
  });

  // "See all reports".
  it('jumps to the reports screen', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in.
    await openDashboard(user);
    // Press the shortcut.
    await user.click(await screen.findByRole('button', { name: 'See all reports' }));
    // The reports screen is open.
    expect(await screen.findByRole('heading', { name: 'Reports' })).toBeInTheDocument();
  });

  // The server cannot be reached.
  it('explains a network problem and lets the person try again', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in while the server works.
    await openDashboard(user);
    await screen.findByRole('button', { name: 'Black headphones' });
    // Now the network fails.
    backend.fetchStub.mockRejectedValue(new TypeError('Failed to fetch'));
    // Go to Reports, which needs the server.
    await goTo(user, 'Reports');
    // A plain message and a retry button.
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

// Tests for the Reports screen.
describe('reports', () => {
  // Closed reports are included.
  it('lists every report, closed ones included', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Reports.
    await openDashboard(user);
    await goTo(user, 'Reports');
    // All three reports are listed.
    expect(await screen.findByRole('button', { name: 'Grey umbrella' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Black headphones' })).toBeInTheDocument();
    expect(screen.getByText('3 results')).toBeInTheDocument();
  });

  // The filters ask the server.
  it('filters by status and by type through the server', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Reports.
    await openDashboard(user);
    await goTo(user, 'Reports');
    await screen.findByRole('button', { name: 'Grey umbrella' });
    // Choose "Closed".
    await user.selectOptions(screen.getByLabelText('Status'), 'CLOSED');
    // Only the closed report remains.
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Black headphones' })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Grey umbrella' })).toBeInTheDocument();
    // The server was asked for closed reports only.
    expect(sent('GET', '/admin/items').at(-1).query.status).toBe('CLOSED');
    // Reset the status, and choose "Found".
    await user.selectOptions(screen.getByLabelText('Status'), '');
    await user.selectOptions(screen.getByLabelText('Type'), 'FOUND');
    // Only the found report remains.
    expect(await screen.findByRole('button', { name: 'Calculator in blue case' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Black headphones' })).not.toBeInTheDocument());
  });

  // Search waits for a pause and needs two letters.
  it('searches after a pause, and not for a single letter', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Reports.
    await openDashboard(user);
    await goTo(user, 'Reports');
    await screen.findByRole('button', { name: 'Grey umbrella' });
    // Type one letter.
    await user.type(screen.getByLabelText('Search'), 'c');
    // Wait long enough for the pause to pass.
    await new Promise((resolve) => setTimeout(resolve, 450));
    // No search was sent.
    expect(sent('GET', '/admin/items').every((call) => call.query.q === undefined)).toBe(true);
    // Type more letters.
    await user.type(screen.getByLabelText('Search'), 'alc');
    // The search is sent once, with the whole word.
    await waitFor(() => expect(sent('GET', '/admin/items').at(-1).query.q).toBe('calc'));
    // Only the calculator remains.
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Black headphones' })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Calculator in blue case' })).toBeInTheDocument();
  });

  // Closing needs a reason.
  it('will not close a report without a reason', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Reports.
    await openDashboard(user);
    await goTo(user, 'Reports');
    // Press Close on the headphones.
    await user.click(await screen.findByRole('button', { name: 'Close Black headphones' }));
    // The question opens.
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading')).toHaveTextContent('Close “Black headphones”?');
    // Confirm with no reason.
    await user.click(within(dialog).getByRole('button', { name: 'Close report' }));
    // A message appears, and nothing was sent.
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Please write a short reason.');
    expect(sent('PATCH', '/admin/items/i1/status')).toHaveLength(0);
  });

  // Cancelling changes nothing.
  it('does nothing when the question is cancelled', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Reports.
    await openDashboard(user);
    await goTo(user, 'Reports');
    // Open the question, then cancel.
    await user.click(await screen.findByRole('button', { name: 'Close Black headphones' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    // The question is gone and nothing was sent.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sent('PATCH', '/admin/items/i1/status')).toHaveLength(0);
  });

  // The Escape key also cancels.
  it('closes the question with the Escape key', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Reports.
    await openDashboard(user);
    await goTo(user, 'Reports');
    // Open the question, then press Escape.
    await user.click(await screen.findByRole('button', { name: 'Close Black headphones' }));
    await user.keyboard('{Escape}');
    // It is gone.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  // The normal close.
  it('closes a report with a reason and shows it as closed', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Reports.
    await openDashboard(user);
    await goTo(user, 'Reports');
    // Press Close and write a reason.
    await user.click(await screen.findByRole('button', { name: 'Close Black headphones' }));
    await user.type(screen.getByLabelText('Reason (required)'), 'Duplicate report.');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close report' }));
    // The server received the reason.
    await waitFor(() => expect(sent('PATCH', '/admin/items/i1/status')).toHaveLength(1));
    expect(sent('PATCH', '/admin/items/i1/status')[0].body).toEqual({ status: 'CLOSED', note: 'Duplicate report.' });
    // A success message is shown and the question is gone.
    expect(await screen.findByText('Report closed.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // The list now offers to reopen it instead.
    expect(await screen.findByRole('button', { name: 'Reopen Black headphones' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close Black headphones' })).not.toBeInTheDocument();
  });

  // The server refuses.
  it('shows the server message inside the question when it refuses, and keeps it open', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Reports.
    await openDashboard(user);
    await goTo(user, 'Reports');
    // Press Close.
    await user.click(await screen.findByRole('button', { name: 'Close Black headphones' }));
    // Meanwhile someone else closes it, so this change is no longer allowed.
    backend.items[0].status = 'CLOSED';
    // Write a reason and confirm.
    await user.type(screen.getByLabelText('Reason (required)'), 'Tidying up.');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close report' }));
    // The server's explanation is shown in the question, which stays open.
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('cannot be changed to CLOSED');
    // And the button works again.
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close report' })).toBeEnabled();
  });

  // Reopening.
  it('reopens a closed report without asking for a reason', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Reports.
    await openDashboard(user);
    await goTo(user, 'Reports');
    // Press Reopen on the umbrella and confirm.
    await user.click(await screen.findByRole('button', { name: 'Reopen Grey umbrella' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reopen report' }));
    // The server was told to open it, with no note.
    await waitFor(() => expect(sent('PATCH', '/admin/items/i3/status')).toHaveLength(1));
    expect(sent('PATCH', '/admin/items/i3/status')[0].body).toEqual({ status: 'OPEN' });
    // A success message is shown, and now it can be closed again.
    expect(await screen.findByText('Report reopened.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Close Grey umbrella' })).toBeInTheDocument();
  });

  // Details, including the private parts only an administrator may see.
  it('opens a report in full, with private details and the writer', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Reports.
    await openDashboard(user);
    await goTo(user, 'Reports');
    // Open the closed umbrella.
    await user.click(await screen.findByRole('button', { name: 'Grey umbrella' }));
    // The panel shows the private details, the close reason and the writer's email.
    const panel = await screen.findByRole('dialog', { name: 'Report details' });
    expect(await within(panel).findByText('Blue sticker inside the case.')).toBeInTheDocument();
    expect(within(panel).getByText('Duplicate report.')).toBeInTheDocument();
    expect(within(panel).getByText('amina@example.com')).toBeInTheDocument();
    // It can be closed again.
    await user.click(within(panel).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'Report details' })).not.toBeInTheDocument();
  });

  // Paging.
  it('pages through the results', async () => {
    // Many more reports, so there is more than one page.
    for (let number = 0; number < 12; number += 1) backend.items.push({ ...backend.items[0], id: `x${number}`, title: `Extra report ${number}`, createdAt: `2026-11-${String(10 + number).padStart(2, '0')}T10:00:00.000Z` });
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Reports.
    await openDashboard(user);
    await goTo(user, 'Reports');
    // The first page of ten, out of fifteen.
    expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument();
    expect(screen.getByText('15 results')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    // Go to the second page.
    await user.click(screen.getByRole('button', { name: 'Next' }));
    // Five reports remain, and the page asked for was 2.
    expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument();
    expect(sent('GET', '/admin/items').at(-1).query.page).toBe('2');
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  // Changing a filter starts again from the first page.
  it('goes back to page 1 when a filter changes', async () => {
    // Many more reports, so there is more than one page.
    for (let number = 0; number < 12; number += 1) backend.items.push({ ...backend.items[0], id: `x${number}`, title: `Extra report ${number}`, createdAt: `2026-11-${String(10 + number).padStart(2, '0')}T10:00:00.000Z` });
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in, open Reports and go to page 2.
    await openDashboard(user);
    await goTo(user, 'Reports');
    await user.click(await screen.findByRole('button', { name: 'Next' }));
    await screen.findByText('Page 2 of 2');
    // Filter by type.
    await user.selectOptions(screen.getByLabelText('Type'), 'LOST');
    // The request for the filtered list asks for page 1, not page 2.
    await waitFor(() => expect(sent('GET', '/admin/items').at(-1).query.reportType).toBe('LOST'));
    expect(sent('GET', '/admin/items').at(-1).query.page).toBe('1');
  });

  // The "stale answer" problem: a slow old answer must not replace a newer one.
  it('ignores a slow old answer that arrives after a newer one', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Reports.
    await openDashboard(user);
    await goTo(user, 'Reports');
    await screen.findByRole('button', { name: 'Grey umbrella' });
    // Make the next list request slow.
    backend.delays['/admin/items'] = 300;
    // Ask for found reports (slow)...
    await user.selectOptions(screen.getByLabelText('Type'), 'FOUND');
    // ...then quickly for lost ones, which should be the answer that stays.
    backend.delays['/admin/items'] = 0;
    await user.selectOptions(screen.getByLabelText('Type'), 'LOST');
    // Wait until the slow answer has had time to arrive.
    await new Promise((resolve) => setTimeout(resolve, 500));
    // The lost reports are showing, not the found one.
    expect(screen.getByRole('button', { name: 'Black headphones' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Calculator in blue case' })).not.toBeInTheDocument();
  });
});

// Tests for the Users screen.
describe('users', () => {
  // The list.
  it('lists the accounts with their role and status', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Users.
    await openDashboard(user);
    await goTo(user, 'Users');
    // Everyone is listed.
    expect(await screen.findByText('Chidi Obi')).toBeInTheDocument();
    expect(screen.getByText('4 results')).toBeInTheDocument();
    // The suspended person is marked.
    const row = screen.getByText('Sola Banned').closest('tr');
    expect(within(row).getByText('Suspended')).toBeInTheDocument();
    // No password information is anywhere on the page.
    expect(document.body.textContent).not.toMatch(/passwordHash/i);
  });

  // The administrator's own row.
  it('gives the signed-in administrator no button on their own row', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Users.
    await openDashboard(user);
    await goTo(user, 'Users');
    // Their own row says so and has no buttons.
    const row = (await screen.findByText('ada@example.com')).closest('tr');
    expect(within(row).getByText('This is you')).toBeInTheDocument();
    expect(within(row).queryByRole('button')).not.toBeInTheDocument();
  });

  // Suspending.
  it('suspends an account after confirming', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Users.
    await openDashboard(user);
    await goTo(user, 'Users');
    // Press Suspend on Chidi.
    await user.click(await screen.findByRole('button', { name: 'Suspend Chidi Obi' }));
    // Nothing is sent until the question is confirmed.
    expect(sent('PATCH', '/admin/users/u3')).toHaveLength(0);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Suspend account' }));
    // The server was told.
    await waitFor(() => expect(sent('PATCH', '/admin/users/u3')).toHaveLength(1));
    expect(sent('PATCH', '/admin/users/u3')[0].body).toEqual({ accountStatus: 'SUSPENDED' });
    // A message is shown, and the row now offers to reactivate.
    expect(await screen.findByText('Chidi Obi has been suspended.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Reactivate Chidi Obi' })).toBeInTheDocument();
  });

  // Reactivating.
  it('reactivates a suspended account', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Users.
    await openDashboard(user);
    await goTo(user, 'Users');
    // Press Reactivate on Sola and confirm.
    await user.click(await screen.findByRole('button', { name: 'Reactivate Sola Banned' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reactivate account' }));
    // The server was told.
    await waitFor(() => expect(sent('PATCH', '/admin/users/u4')[0].body).toEqual({ accountStatus: 'ACTIVE' }));
    // A message is shown.
    expect(await screen.findByText('Sola Banned has been reactivated.')).toBeInTheDocument();
  });

  // Filters.
  it('filters by account status and searches by name or email', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Users.
    await openDashboard(user);
    await goTo(user, 'Users');
    await screen.findByText('Chidi Obi');
    // Only suspended accounts.
    await user.selectOptions(screen.getByLabelText('Account'), 'SUSPENDED');
    await waitFor(() => expect(screen.queryByText('Chidi Obi')).not.toBeInTheDocument());
    expect(screen.getByText('Sola Banned')).toBeInTheDocument();
    expect(sent('GET', '/admin/users').at(-1).query.accountStatus).toBe('SUSPENDED');
    // Back to all accounts, then search for part of an email.
    await user.selectOptions(screen.getByLabelText('Account'), '');
    await user.type(screen.getByLabelText('Search'), 'amina@');
    // Only Amina remains.
    await waitFor(() => expect(screen.queryByText('Chidi Obi')).not.toBeInTheDocument());
    expect(screen.getByText('Amina Yusuf')).toBeInTheDocument();
  });

  // The server refuses.
  it('shows the server message when a change is refused', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in and open Users.
    await openDashboard(user);
    await goTo(user, 'Users');
    // Press Suspend.
    await user.click(await screen.findByRole('button', { name: 'Suspend Chidi Obi' }));
    // The account disappears from the server before the change is made.
    backend.users.splice(2, 1);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Suspend account' }));
    // The server's message is shown in the question.
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('User not found.');
  });
});

// ---- Claims -------------------------------------------------------------------------------------

// Open the Claims screen from the menu and wait for its first row.
async function openClaims(user) {
  // Sign in.
  await openDashboard(user);
  // Open the screen.
  await goTo(user, 'Claims');
  // The oldest waiting claim's row appears.
  await screen.findByRole('button', { name: 'Review claim by Chidi Obi' });
}
// Open the panel of the claim made by the named person.
async function openClaim(user, name) {
  // Press its Review button.
  await user.click(screen.getByRole('button', { name: `Review claim by ${name}` }));
  // The panel's content arrives.
  return within(await screen.findByRole('dialog', { name: 'Claim details' }));
}

// Tests for the claims screen and the claims numbers on the overview.
describe('claims', () => {
  // The overview counts the claims and points at them.
  it('the overview counts the waiting claims and has a button that opens them', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Sign in.
    await openDashboard(user);
    // The card says two claims are waiting out of two.
    const card = (await screen.findByText('Claims waiting')).closest('.card');
    expect(within(card).getByText('2')).toBeInTheDocument();
    expect(within(card).getByText('2 in total')).toBeInTheDocument();
    // A prompt says the same, with a button.
    expect(screen.getByText('2 claims are waiting for a decision.')).toBeInTheDocument();
    // The button opens the Claims screen.
    await user.click(screen.getByRole('button', { name: 'Review claims' }));
    expect(await screen.findByRole('heading', { name: 'Claims' })).toBeInTheDocument();
  });

  // The list shows only what is safe, oldest first, for the waiting status.
  it('lists the waiting claims, oldest first, and never shows the proof in the list', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Open the screen.
    await openClaims(user);
    // The server was asked for the waiting claims, ten to a page.
    expect(sent('GET', '/admin/claims')[0].query).toMatchObject({ status: 'PENDING', page: '1', limit: '10' });
    // Both claims are listed, the older one first.
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('Chidi Obi')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Sola Banned')).toBeInTheDocument();
    // Each row names the item and its status.
    expect(within(rows[0]).getByText('Calculator in blue case')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Waiting')).toBeInTheDocument();
    // Nothing the claimants wrote is on the page.
    expect(screen.queryByText(/T\.K\./)).not.toBeInTheDocument();
    expect(screen.queryByText(/blue case\./)).not.toBeInTheDocument();
  });

  // The panel puts the claimant's answers beside the finder's private details.
  it('opens a claim with the proof beside what the finder recorded, and both people\'s contact details', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Open the screen and the first claim.
    await openClaims(user);
    const panel = await openClaim(user, 'Chidi Obi');
    // What the claimant said.
    const said = within(await panel.findByRole('region', { name: 'What the claimant said' }));
    expect(said.getByText('I left it on a desk in the library on Monday.')).toBeInTheDocument();
    expect(said.getByText('The initials T.K. are scratched on the back.')).toBeInTheDocument();
    // What the finder recorded privately.
    const recorded = within(panel.getByRole('region', { name: 'What the finder recorded' }));
    expect(recorded.getByText('Initials T.K. scratched on the back.')).toBeInTheDocument();
    expect(recorded.getByText('Security office, shelf A')).toBeInTheDocument();
    // The claimant's contact details, and the finder's.
    expect(panel.getByText('chidi@example.com')).toBeInTheDocument();
    expect(panel.getByText('amina@example.com')).toBeInTheDocument();
    // The other waiting claim is mentioned.
    expect(panel.getByText(/1 other claim is waiting on this item/)).toBeInTheDocument();
    // The server was asked for this claim in full.
    expect(sent('GET', '/admin/claims/c1')).toHaveLength(1);
  });

  // An approval, with a note, from start to finish.
  it('approves a claim with a pickup note; the item is approved for return and the other claim is rejected', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Open the first claim.
    await openClaims(user);
    const panel = await openClaim(user, 'Chidi Obi');
    // Press Approve and write a note.
    await user.click(await panel.findByRole('button', { name: 'Approve claim' }));
    const question = within(screen.getByRole('dialog', { name: 'Approve this claim?' }));
    await user.type(question.getByLabelText(/Note for the claimant/), 'Collect it from the security office before 4 pm.');
    await user.click(question.getByRole('button', { name: 'Approve claim' }));
    // The server got the decision and the note.
    await waitFor(() => expect(sent('PATCH', '/admin/claims/c1/review')).toHaveLength(1));
    expect(sent('PATCH', '/admin/claims/c1/review')[0].body).toEqual({ decision: 'APPROVE', note: 'Collect it from the security office before 4 pm.' });
    // The panel closes and the result is announced.
    expect(await screen.findByText('Claim approved. The item is now approved for return.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // Nobody is waiting any more.
    expect(await screen.findByText('No claims are waiting for a decision.')).toBeInTheDocument();
    // The report moved on, and the other claim was rejected.
    expect(backend.items.find((item) => item.id === 'i2').status).toBe('APPROVED_FOR_RETURN');
    expect(backend.claims.find((claim) => claim.id === 'c2')).toMatchObject({ status: 'REJECTED', reviewNote: 'Another claim for this item was approved.' });
  });

  // An approval does not need a note.
  it('approves without a note when none is typed, and sends no note at all', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Open the first claim and approve it with an empty note.
    await openClaims(user);
    const panel = await openClaim(user, 'Chidi Obi');
    await user.click(await panel.findByRole('button', { name: 'Approve claim' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Approve this claim?' })).getByRole('button', { name: 'Approve claim' }));
    // Only the decision was sent.
    await waitFor(() => expect(sent('PATCH', '/admin/claims/c1/review')).toHaveLength(1));
    expect(sent('PATCH', '/admin/claims/c1/review')[0].body).toEqual({ decision: 'APPROVE' });
  });

  // A rejection must be explained, and is shown to the claimant.
  it('refuses to reject without a reason, then rejects with one; the item stays under verification while another claim waits', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Open the first claim and press Reject.
    await openClaims(user);
    const panel = await openClaim(user, 'Chidi Obi');
    await user.click(await panel.findByRole('button', { name: 'Reject claim' }));
    const question = within(screen.getByRole('dialog', { name: 'Reject this claim?' }));
    // Confirm with no reason: the form stops it, and nothing is sent.
    await user.click(question.getByRole('button', { name: 'Reject claim' }));
    expect(await question.findByRole('alert')).toHaveTextContent('Please write a short reason.');
    expect(sent('PATCH', '/admin/claims/c1/review')).toHaveLength(0);
    // Give a reason and confirm.
    await user.type(question.getByLabelText('Reason (required)'), 'The initials do not match.');
    await user.click(question.getByRole('button', { name: 'Reject claim' }));
    // The reason went to the server.
    await waitFor(() => expect(sent('PATCH', '/admin/claims/c1/review')).toHaveLength(1));
    expect(sent('PATCH', '/admin/claims/c1/review')[0].body).toEqual({ decision: 'REJECT', note: 'The initials do not match.' });
    expect(await screen.findByText('Claim rejected.')).toBeInTheDocument();
    // The other claim still waits, so the item stays under verification.
    expect(backend.items.find((item) => item.id === 'i2').status).toBe('UNDER_VERIFICATION');
    expect(screen.queryByRole('button', { name: 'Review claim by Chidi Obi' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Review claim by Sola Banned' })).toBeInTheDocument();
  });

  // Rejecting the last waiting claim opens the item again.
  it('rejecting the last waiting claim opens the item again', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Only one claim is waiting.
    backend.claims[1].status = 'WITHDRAWN';
    // Open it and reject it.
    await openClaims(user);
    const panel = await openClaim(user, 'Chidi Obi');
    await user.click(await panel.findByRole('button', { name: 'Reject claim' }));
    const question = within(screen.getByRole('dialog', { name: 'Reject this claim?' }));
    await user.type(question.getByLabelText('Reason (required)'), 'Not the owner.');
    await user.click(question.getByRole('button', { name: 'Reject claim' }));
    // The item is open again.
    await screen.findByText('Claim rejected.');
    expect(backend.items.find((item) => item.id === 'i2').status).toBe('OPEN');
  });

  // The server's refusal is shown inside the question and the panel stays.
  it('shows the server\'s refusal inside the question when the claim was already decided', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Open the first claim.
    await openClaims(user);
    const panel = await openClaim(user, 'Chidi Obi');
    await panel.findByRole('button', { name: 'Approve claim' });
    // Meanwhile, someone else decides it.
    backend.claims[0].status = 'REJECTED';
    // Try to approve.
    await user.click(panel.getByRole('button', { name: 'Approve claim' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Approve this claim?' })).getByRole('button', { name: 'Approve claim' }));
    // The refusal is shown in the question, which stays open.
    expect(await within(screen.getByRole('dialog', { name: 'Approve this claim?' })).findByRole('alert')).toHaveTextContent('This claim has already been decided.');
    expect(screen.getByRole('dialog', { name: 'Claim details' })).toBeInTheDocument();
  });

  // Escape closes the question first, then the panel.
  it('Escape closes the question first and only then the panel', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Open the first claim and the approve question.
    await openClaims(user);
    const panel = await openClaim(user, 'Chidi Obi');
    await user.click(await panel.findByRole('button', { name: 'Approve claim' }));
    expect(screen.getByRole('dialog', { name: 'Approve this claim?' })).toBeInTheDocument();
    // The first Escape closes only the question.
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Approve this claim?' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Claim details' })).toBeInTheDocument();
    // The second closes the panel.
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Claim details' })).not.toBeInTheDocument();
  });

  // Decided claims show the decision, not the buttons.
  it('a decided claim shows its decision and has no Approve or Reject buttons', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // The first claim was approved earlier.
    Object.assign(backend.claims[0], { status: 'APPROVED', reviewNote: 'Collect it from the office.', reviewedAt: '2026-12-04T12:00:00.000Z' });
    // Open the screen and show approved claims.
    await openDashboard(user);
    await goTo(user, 'Claims');
    await user.selectOptions(await screen.findByLabelText('Status'), 'APPROVED');
    // Its button says View, not Review.
    await user.click(await screen.findByRole('button', { name: 'View claim by Chidi Obi' }));
    const panel = within(await screen.findByRole('dialog', { name: 'Claim details' }));
    // The decision is shown.
    expect(await panel.findByText('Collect it from the office.')).toBeInTheDocument();
    // There is nothing left to decide.
    expect(panel.queryByRole('button', { name: 'Approve claim' })).not.toBeInTheDocument();
    expect(panel.queryByRole('button', { name: 'Reject claim' })).not.toBeInTheDocument();
  });

  // The "All" filter sends no status.
  it('the All filter asks for every status', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Open the screen.
    await openClaims(user);
    // Choose All.
    await user.selectOptions(screen.getByLabelText('Status'), 'All');
    // The next request has no status.
    await waitFor(() => expect(sent('GET', '/admin/claims').length).toBeGreaterThan(1));
    expect(sent('GET', '/admin/claims').at(-1).query.status).toBeUndefined();
  });

  // A claim that has gone shows an error with Try again.
  it('shows the server\'s message when a claim cannot be found', async () => {
    // A person at the keyboard.
    const user = userEvent.setup();
    // Open the screen.
    await openClaims(user);
    // The claim disappears before it is opened.
    backend.claims.splice(0, 1);
    // Try to open it.
    await user.click(screen.getByRole('button', { name: 'Review claim by Chidi Obi' }));
    // The message is shown inside the panel.
    expect(await within(await screen.findByRole('dialog', { name: 'Claim details' })).findByRole('alert')).toHaveTextContent('Claim not found.');
  });
});
