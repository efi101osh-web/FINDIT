// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Example accounts and reports for a demonstration, so the app is not empty when you show it.
// Everything made here is clearly marked as demo data, and `removeDemoData` deletes exactly that
// and nothing else (documentation/DECISIONS.md D-048).

// Load Node's built-in random numbers (secure enough for a throwaway password).
const crypto = require('crypto');
// Load the account model.
const User = require('../models/User');
// Load the report model.
const Item = require('../models/Item');
// Load the claim model.
const Claim = require('../models/Claim');
// Load the status names.
const { ITEM_STATUSES, CLAIM_STATUSES, ACTIVE_CLAIM_STATUSES } = require('../config/constants');

// The two demo accounts. ".test" is a reserved ending that can never be a real email address.
const DEMO_ACCOUNTS = Object.freeze([
  { fullName: 'Demo Student One', email: 'demo.one@demo.findit.test' },
  { fullName: 'Demo Student Two', email: 'demo.two@demo.findit.test' },
]);

// Ten example reports. `owner` is the position of the writer in DEMO_ACCOUNTS; `daysAgo` is how
// long ago it happened. Every report follows the same rules as one typed into the app.
const DEMO_REPORTS = Object.freeze([
  { owner: 0, reportType: 'LOST', title: 'Black wireless headphones', category: 'ELECTRONICS', colour: 'BLACK', generalLocation: 'LIBRARY', locationDetail: 'Main library, second floor', description: 'Over-ear wireless headphones in a black zip case. Left on a study desk near the window.', approximateTime: 'AFTERNOON', privateDetails: 'Scratch on the left earcup; blue sticker inside the case.', daysAgo: 1 },
  { owner: 0, reportType: 'LOST', title: 'Student ID card', category: 'WALLETS_AND_CARDS', colour: 'BLUE', generalLocation: 'CLASSROOM', locationDetail: 'BBS Class 102', description: 'University ID card on a blue lanyard, dropped after the morning lecture.', approximateTime: 'MORNING', privateDetails: 'The corner of the card is cracked.', daysAgo: 2 },
  { owner: 0, reportType: 'LOST', title: 'Brown leather wallet', category: 'WALLETS_AND_CARDS', colour: 'BROWN', generalLocation: 'CAFETERIA', locationDetail: 'Old Cafeteria', description: 'Small brown leather wallet with a gold clasp. It may have been left on a table.', approximateTime: 'EVENING', privateDetails: 'A folded photo of a dog is behind the cards.', daysAgo: 3 },
  { owner: 0, reportType: 'LOST', title: 'Chemistry textbook', category: 'BOOKS_AND_STATIONERY', colour: 'BLUE', generalLocation: 'LIBRARY', locationDetail: 'Main library, first floor', description: 'Blue second-year chemistry textbook with sticky notes on many pages.', approximateTime: 'AFTERNOON', privateDetails: 'My name is written inside the back cover.', daysAgo: 4 },
  { owner: 0, reportType: 'LOST', title: 'Silver laptop charger', category: 'ELECTRONICS', colour: 'SILVER', generalLocation: 'MALE_HALLS', locationDetail: 'Winslow', description: 'Silver laptop charger with a long cable, left plugged in near the reading area.', approximateTime: 'NIGHT', privateDetails: 'The cable is wrapped in red tape near the plug.', daysAgo: 5 },
  { owner: 1, reportType: 'FOUND', title: 'Set of keys with a blue tag', category: 'KEYS', colour: 'SILVER', generalLocation: 'GATES', locationDetail: 'Main gate', description: 'Three keys on a ring with a blue plastic tag, found on the ground near the gate.', approximateTime: 'MORNING', privateDetails: 'The tag has the number 14 written on it.', handedToOffice: true, privateStorageLocation: 'Security Office, shelf B', daysAgo: 1 },
  { owner: 1, reportType: 'FOUND', title: 'Scientific calculator', category: 'ELECTRONICS', colour: 'GREY', generalLocation: 'CLASSROOM', locationDetail: 'BBS Class 105', description: 'Grey scientific calculator with a sliding cover, found under a seat after a lecture.', approximateTime: 'AFTERNOON', privateDetails: 'There is a small crack in the corner of the cover.', handedToOffice: false, daysAgo: 2 },
  { owner: 1, reportType: 'FOUND', title: 'Green water bottle', category: 'ACCESSORIES', colour: 'GREEN', generalLocation: 'SPORTS', locationDetail: 'Football field', description: 'Green metal water bottle with stickers on the side, left on the bench.', approximateTime: 'EVENING', privateDetails: 'One sticker is of a yellow lightning bolt.', handedToOffice: false, daysAgo: 3 },
  { owner: 1, reportType: 'FOUND', title: 'Grey hoodie', category: 'CLOTHING', colour: 'GREY', generalLocation: 'SHOPS', locationDetail: 'Bookshop', description: 'Medium grey zip-up hoodie, found on a chair outside the bookshop.', approximateTime: 'AFTERNOON', privateDetails: 'There is a name tag sewn into the collar.', handedToOffice: false, daysAgo: 4 },
  { owner: 1, reportType: 'FOUND', title: 'Black backpack', category: 'BAGS', colour: 'BLACK', generalLocation: 'ADMIN', locationDetail: 'Student affairs office', description: 'Black backpack with a red zip, handed in at the office with books inside.', approximateTime: 'MORNING', privateDetails: 'A keyring shaped like a football hangs from the front zip.', handedToOffice: true, privateStorageLocation: 'Student affairs office, cupboard 2', daysAgo: 5 },
]);

// Midnight (UTC) of the day that was `days` days ago.
const dayAgo = (days) => {
  // Start from now.
  const date = new Date();
  // Go back the given number of days.
  date.setUTCDate(date.getUTCDate() - days);
  // Cut the time of day, because a report only stores the day.
  date.setUTCHours(0, 0, 0, 0);
  // Hand back the date.
  return date;
};

// A throwaway password such as "Findit-4821-qmzr": it has letters and numbers, so it passes the rules.
function makeDemoPassword() {
  // Four digits.
  const digits = crypto.randomInt(1000, 10000);
  // Four lower-case letters.
  const letters = Array.from({ length: 4 }, () => String.fromCharCode(97 + crypto.randomInt(26))).join('');
  // Put them together.
  return `Findit-${digits}-${letters}`;
}

// Creates the demo accounts and reports that do not exist yet. Safe to run again: nothing is duplicated
// and existing accounts keep their password. `passwords` is the password service.
async function seedDemoData({ passwords, password = makeDemoPassword() }) {
  // The accounts, in the same order as DEMO_ACCOUNTS.
  const users = [];
  // How many accounts were new.
  let createdUsers = 0;
  // Go through the demo accounts.
  for (const account of DEMO_ACCOUNTS) {
    // Is it there already?
    let user = await User.findOne({ email: account.email });
    // No: create it with the throwaway password.
    if (!user) {
      // Save the new account.
      user = await User.create({ fullName: account.fullName, email: account.email, passwordHash: await passwords.hash(password) });
      // Count it.
      createdUsers += 1;
    }
    // Remember it.
    users.push(user);
  }

  // How many reports were new.
  let createdItems = 0;
  // Go through the example reports, in order.
  for (const [index, report] of DEMO_REPORTS.entries()) {
    // Split the bookkeeping fields from the report itself.
    const { owner, daysAgo, ...fields } = report;
    // The writer.
    const user = users[owner];
    // Skip a report this person already has with the same title.
    if (await Item.exists({ reporterId: user._id, title: fields.title })) continue;
    // Create it. It is made to look as if it was written a little while ago, with the newest first.
    await Item.create({
      ...fields,
      dateOccurred: dayAgo(daysAgo),
      reporterId: user._id,
      status: ITEM_STATUSES.OPEN,
      createdAt: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000 + index * 60 * 1000),
    });
    // Count it.
    createdItems += 1;
  }

  // Say what happened. The password is only meaningful when an account was just created.
  return { createdUsers, createdItems, password: createdUsers > 0 ? password : null };
}

// Deletes the demo accounts and everything they wrote or claimed, and nothing else.
async function removeDemoData() {
  // Find the demo accounts by their exact email addresses.
  const users = await User.find({ email: { $in: DEMO_ACCOUNTS.map((account) => account.email) } }).select('_id');
  // Their ids.
  const ids = users.map((user) => user._id);
  // Find the reports the demo accounts wrote, because claims on them must go too.
  const demoItems = await Item.find({ reporterId: { $in: ids } }).select('_id');
  // Their ids.
  const demoItemIds = demoItems.map((item) => item._id);
  // Find the claims that will lose their meaning: those made BY a demo account, and those made ON a demo report.
  const doomedClaims = await Claim.find({ $or: [{ claimantId: { $in: ids } }, { foundItemId: { $in: demoItemIds } }] }).select('foundItemId');
  // Delete exactly those claims (a real person's claim on a real report is not in this list).
  const claims = await Claim.deleteMany({ _id: { $in: doomedClaims.map((claim) => claim._id) } });
  // Delete the reports they wrote.
  const items = await Item.deleteMany({ reporterId: { $in: ids } });
  // Delete the accounts.
  const accounts = await User.deleteMany({ _id: { $in: ids } });
  // A real report may have been waiting on one of the deleted claims, so look at each one that is left.
  const touched = [...new Set(doomedClaims.map((claim) => String(claim.foundItemId)))];
  // Go through the reports that had a deleted claim.
  for (const itemId of touched) {
    // Is anyone still waiting on, or approved for, this report?
    const stillClaimed = await Claim.exists({ foundItemId: itemId, status: { $in: [...ACTIVE_CLAIM_STATUSES, CLAIM_STATUSES.APPROVED] } });
    // Somebody is: leave the report as it is.
    if (stillClaimed) continue;
    // Nobody is: a report stuck in "under verification" or "approved for return" goes back to open (a report that was already deleted is simply not found).
    await Item.updateOne({ _id: itemId, status: { $in: [ITEM_STATUSES.UNDER_VERIFICATION, ITEM_STATUSES.APPROVED_FOR_RETURN] } }, { status: ITEM_STATUSES.OPEN });
  }
  // Say how many of each were removed.
  return { removedUsers: accounts.deletedCount, removedItems: items.deletedCount, removedClaims: claims.deletedCount };
}

// Make these available to other files.
module.exports = { DEMO_ACCOUNTS, DEMO_REPORTS, seedDemoData, removeDemoData, makeDemoPassword, dayAgo };
