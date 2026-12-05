// Reads every project source file with the real JavaScript parser (Babel) and writes a JSON file that says,
// for each line, what starts or ends there (a statement, a function, a call, a screen element ...).
// The PDF builder (build_manuals.py) uses it to explain every line accurately.
// Run:  node analyze.js <project root> <output json>
// Load Node's file helpers.
const fs = require('fs');
// Load Node's path helpers.
const path = require('path');
// The project root and the output file come from the command line.
const [root, outFile] = process.argv.slice(2);
// Find the parser inside the phone app's installed packages.
const parser = require(require.resolve('@babel/parser', { paths: [path.join(root, 'mobile-app')] }));

// The files that are analysed, passed in as a JSON list by the builder (one path per line in a text file).
const fileList = fs.readFileSync(path.join(__dirname, 'build_files.txt'), 'utf8').split('\n').filter(Boolean);

// Collapse whitespace and cut long text so that it fits in a sentence.
function short(text, max = 60) {
  // Replace every run of spaces and line breaks by one space, and every backtick by a quote (a backtick would break the notes' own markup).
  const flat = String(text).replace(/\s+/g, ' ').replace(/`/g, "'").trim();
  // Return the text, or its first part followed by "...".
  return flat.length > max ? flat.slice(0, max - 1) + '...' : flat;
}

// Walk every node of a syntax tree and call visit(node, parent, key).
function walk(node, parent, key, visit) {
  // Ignore anything that is not a node.
  if (!node || typeof node.type !== 'string') return;
  // Tell the visitor about this node.
  visit(node, parent, key);
  // Go through every property of the node.
  for (const name of Object.keys(node)) {
    // Skip comment lists and location data.
    if (['loc', 'leadingComments', 'trailingComments', 'innerComments', 'extra', 'range'].includes(name)) continue;
    // Read the child value.
    const child = node[name];
    // A list of children: visit each one.
    if (Array.isArray(child)) child.forEach((c) => walk(c, node, name, visit));
    // A single child: visit it.
    else if (child && typeof child === 'object') walk(child, node, name, visit);
  }
}

// Analyse one file and return everything the builder needs.
function analyse(file) {
  // Read the file text.
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  // Split it into lines (line numbers start at 1).
  const lines = source.split('\n');
  // Parse it. "unambiguous" accepts both "import" files and "require" files; JSX is switched on for every file.
  const ast = parser.parse(source, { sourceType: 'unambiguous', plugins: ['jsx'], errorRecovery: false });

  // The source text of a node with any comments inside it taken out (so a note never quotes a comment as if it were code).
  const withoutComments = (node) => {
    // Start with the whole text of the node.
    let out = '';
    // Walk along the node's text, skipping every comment that lies inside it.
    let at = node.start;
    // Go through the file's comments in order.
    for (const c of ast.comments) {
      // Ignore comments outside this node.
      if (c.start < node.start || c.end > node.end) continue;
      // Keep the code before the comment.
      out += source.slice(at, c.start);
      // Continue after the comment.
      at = c.end;
    }
    // Keep the rest of the node's text.
    return out + source.slice(at, node.end);
  };
  // The text of a node, cut short.
  const text = (node, max) => short(withoutComments(node), max);
  // The text of a node, whole.
  const raw = (node) => withoutComments(node);

  // Describe a value in plain English (used for "assigns ...", "returns ...", "property x: ...").
  function valueWords(node) {
    // Nothing there.
    if (!node) return 'nothing';
    // Pick the wording by node type.
    switch (node.type) {
      // A fixed piece of text.
      case 'StringLiteral': return `the text ${text(node, 40)}`;
      // A number.
      case 'NumericLiteral': return `the number ${node.value}`;
      // true or false.
      case 'BooleanLiteral': return `${node.value}`;
      // null.
      case 'NullLiteral': return 'null (no value)';
      // A template string.
      case 'TemplateLiteral': return `a text built from a template ${text(node, 40)}`;
      // A list.
      case 'ArrayExpression': return `an array of ${node.elements.length} item(s)`;
      // An object.
      case 'ObjectExpression': return `an object with ${node.properties.length} field(s)`;
      // A function.
      case 'ArrowFunctionExpression': case 'FunctionExpression': return `${node.async ? 'an async ' : 'a '}function`;
      // A name.
      case 'Identifier': return `the value of ${node.name}`;
      // Something awaited.
      case 'AwaitExpression': return `the awaited result of ${text(node.argument, 45)}`;
      // A call.
      case 'CallExpression': return `the result of calling ${text(node.callee, 40)}(...)`;
      // A new object.
      case 'NewExpression': return `a new ${text(node.callee, 30)} object`;
      // A condition.
      case 'ConditionalExpression': return `one of two values chosen by ${text(node.test, 35)}`;
      // && || ??.
      case 'LogicalExpression': return `the result of ${text(node, 50)}`;
      // Screen markup.
      case 'JSXElement': case 'JSXFragment': return 'a piece of screen markup (JSX)';
      // Anything else: show the code itself.
      default: return `\`${text(node, 50)}\``;
    }
  }

  // The parameter list of a function, as text.
  const paramsText = (fn) => fn.params.map((p) => text(p, 40)).join(', ');
  // The words for the kind of function.
  const fnWords = (fn) => `${fn.async ? 'async ' : ''}function`;

  // A short name for a node that opens and closes over several lines (used by the "closes" notes).
  function closableLabel(node) {
    // Pick by type.
    switch (node.type) {
      // A { } block.
      case 'BlockStatement': return 'block';
      // An { } object.
      case 'ObjectExpression': return 'object';
      // An [ ] list.
      case 'ArrayExpression': return 'array';
      // A call with ( ).
      case 'CallExpression': return `call to ${text(node.callee, 30)}`;
      // A screen element.
      case 'JSXElement': return `<${text(node.openingElement.name, 30)}> element`;
      // A function.
      case 'ArrowFunctionExpression': case 'FunctionExpression': case 'FunctionDeclaration': return 'function';
      // A class.
      case 'ClassBody': return 'class body';
      // A template.
      case 'TemplateLiteral': return 'template text';
      // Anything else is not described.
      default: return null;
    }
  }

  // The notes that start on each line, and the nodes that end on each line.
  const starts = {};
  // Nodes that end on a line.
  const ends = {};
  // The start line of the statement that contains each line (used for "continues the statement").
  const stmtStart = {};
  // Facts for the builder.
  const functions = [];
  // Imports and requires.
  const imports = [];
  // Hooks that are called.
  const hooks = [];
  // useState declarations.
  const states = [];
  // Names that are exported.
  const exportsList = [];
  // Screen element names used.
  const jsxTags = new Set();

  // Add a note to a line (the note carries a priority so that the most useful ones are kept).
  const addNote = (line, priority, note) => {
    // Make the list for the line if it does not exist.
    (starts[line] = starts[line] || []).push({ priority, note });
  };

  // The statement node types (used to find the "statement that contains this line").
  const STATEMENTS = new Set(['ImportDeclaration', 'ExportNamedDeclaration', 'ExportDefaultDeclaration', 'VariableDeclaration', 'ExpressionStatement', 'ReturnStatement', 'IfStatement', 'ForStatement', 'ForOfStatement', 'ForInStatement', 'WhileStatement', 'TryStatement', 'ThrowStatement', 'FunctionDeclaration', 'ClassDeclaration', 'SwitchStatement']);

  // Visit every node once and collect notes.
  walk(ast.program, null, null, (node, parent, key) => {
    // Where the node starts and ends.
    const sl = node.loc.start.line;
    // End line.
    const el = node.loc.end.line;
    // Remember the end of closable nodes that span several lines.
    if (sl < el && closableLabel(node)) (ends[el] = ends[el] || []).push({ label: closableLabel(node), startLine: sl, size: node.end - node.start });
    // Mark the lines covered by a statement (the innermost statement wins because deeper ones are visited later).
    if (STATEMENTS.has(node.type)) for (let l = sl; l <= el; l += 1) stmtStart[l] = sl;

    // Describe the node by type.
    switch (node.type) {
      // 'use strict'.
      case 'Directive':
        addNote(sl, 1, `Turns on JavaScript's strict mode for this file (${raw(node.value)}). Strict mode makes some silent mistakes into real errors.`);
        break;
      // import x from 'y'.
      case 'ImportDeclaration': {
        // The imported names.
        const names = node.specifiers.map((s) => (s.type === 'ImportDefaultSpecifier' ? `the default export as ${s.local.name}` : s.type === 'ImportNamespaceSpecifier' ? `everything as ${s.local.name}` : (s.imported.name === s.local.name ? s.local.name : `${s.imported.name} (used here as ${s.local.name})`)));
        // Save for the dependency tables.
        imports.push({ kind: 'import', source: node.source.value, names: node.specifiers.map((s) => s.local.name), line: sl });
        // The note.
        addNote(sl, 1, names.length ? `Imports ${names.join(', ')} from "${node.source.value}", so this file can use it.` : `Imports "${node.source.value}" only for its side effect (it runs once; nothing is named).`);
        break;
      }
      // export default.
      case 'ExportDefaultDeclaration':
        addNote(sl, 1, `Exports ${node.declaration.id ? node.declaration.id.name : text(node.declaration, 30)} as this file's default export: it is what \`import X from\` gives to other files.`);
        exportsList.push({ name: node.declaration.id ? node.declaration.id.name : 'default', line: sl, kind: 'default' });
        break;
      // export const/function.
      case 'ExportNamedDeclaration': {
        // Names exported by the declaration.
        const d = node.declaration;
        // List them.
        const names = d ? (d.declarations ? d.declarations.map((x) => x.id.name) : d.id ? [d.id.name] : []) : node.specifiers.map((s) => s.exported.name);
        // Remember them.
        names.forEach((n) => exportsList.push({ name: n, line: sl, kind: 'named' }));
        // The note.
        addNote(sl, 1, `Exports ${names.join(', ')} by name, so other files can import it with \`import { ${names[0]} }\`.`);
        break;
      }
      // const a = ...
      case 'VariableDeclaration': {
        // One note per declarator on its first line.
        for (const decl of node.declarations) {
          // The declared name(s).
          const target = decl.id.type === 'Identifier' ? `\`${decl.id.name}\`` : `${text(decl.id, 45)} (taking those values out of the right-hand side)`;
          // The kind in words.
          const kind = node.kind === 'const' ? 'a constant (it cannot be re-assigned)' : node.kind === 'let' ? 'a variable (it can be re-assigned later)' : 'a variable';
          // Special: require().
          if (decl.init && decl.init.type === 'CallExpression' && decl.init.callee.name === 'require') {
            // Save for the dependency tables.
            imports.push({ kind: 'require', source: decl.init.arguments[0] && decl.init.arguments[0].value, names: decl.id.type === 'Identifier' ? [decl.id.name] : decl.id.properties ? decl.id.properties.map((p) => p.value && p.value.name).filter(Boolean) : [], line: sl });
            // The note.
            addNote(decl.loc.start.line, 1, `Loads the module "${decl.init.arguments[0] && decl.init.arguments[0].value}" with require() and keeps it as ${target}.`);
          // Special: useState.
          } else if (decl.init && decl.init.type === 'CallExpression' && decl.init.callee.name === 'useState') {
            // Save the state facts.
            states.push({ text: text(decl, 90), line: decl.loc.start.line });
            // The note.
            addNote(decl.loc.start.line, 1, decl.id.type === 'ArrayPattern' && decl.id.elements.length === 2 ? `Creates a piece of state: \`${text(decl.id.elements[0], 30)}\` holds the current value and \`${text(decl.id.elements[1], 30)}\` is the function that changes it (and redraws the screen). It starts as ${decl.init.arguments[0] ? text(decl.init.arguments[0], 30) : 'undefined'}.` : `Creates a piece of state starting as ${decl.init.arguments[0] ? text(decl.init.arguments[0], 30) : 'undefined'}.`);
          // A function value.
          } else if (decl.init && ['ArrowFunctionExpression', 'FunctionExpression'].includes(decl.init.type)) {
            // Save the function facts.
            functions.push({ name: decl.id.name, kind: 'arrow', async: decl.init.async, params: paramsText(decl.init), startLine: decl.loc.start.line, endLine: decl.loc.end.line });
            // The note.
            addNote(decl.loc.start.line, 1, `Defines ${target} as ${decl.init.async ? 'an async ' : 'a '}function that takes (${paramsText(decl.init)}).`);
          // Anything else.
          } else {
            // The note.
            addNote(decl.loc.start.line, 1, `Declares ${target} as ${kind}, set to ${valueWords(decl.init)}.`);
          }
        }
        break;
      }
      // function name() {}
      case 'FunctionDeclaration':
        functions.push({ name: node.id ? node.id.name : 'anonymous', kind: 'function', async: node.async, params: paramsText(node), startLine: sl, endLine: el });
        addNote(sl, 1, `Defines the ${fnWords(node)} \`${node.id ? node.id.name : 'anonymous'}\` which takes (${paramsText(node)}). Its body is the block that follows.`);
        break;
      // class X {}
      case 'ClassDeclaration':
        addNote(sl, 1, `Defines the class \`${node.id.name}\`${node.superClass ? ` which extends (is a special kind of) \`${text(node.superClass, 30)}\`` : ''}. A class is a blueprint for making objects.`);
        break;
      // methods inside classes.
      case 'ClassMethod':
        functions.push({ name: text(node.key, 30), kind: node.kind === 'constructor' ? 'constructor' : 'method', async: node.async, params: paramsText(node), startLine: sl, endLine: el });
        addNote(sl, 1, node.kind === 'constructor' ? `The constructor: it runs each time a new object is made from this class, with (${paramsText(node)}).` : `Defines the ${node.static ? 'static ' : ''}method \`${text(node.key, 30)}\` (${paramsText(node)}).${node.static ? ' A static method is called on the class itself, not on an object.' : ''}`);
        break;
      // methods inside objects.
      case 'ObjectMethod':
        addNote(sl, 2, `Defines the method \`${text(node.key, 30)}\` (${paramsText(node)}) inside this object.`);
        break;
      // if (...)
      case 'IfStatement':
        addNote(sl, 1, `Checks the condition \`${text(node.test, 70)}\`. The code after it runs only when the condition is true${node.alternate ? '; otherwise the else part runs' : ''}.`);
        break;
      // for (...) of ...
      case 'ForOfStatement':
        addNote(sl, 1, `Loops over every item of \`${text(node.right, 40)}\`, naming the current item \`${text(node.left, 30)}\`.`);
        break;
      // for (;;)
      case 'ForStatement':
        addNote(sl, 1, 'A counting loop: set-up, a test that is checked before each round, and a step after each round.');
        break;
      // while.
      case 'WhileStatement':
        addNote(sl, 1, `Repeats the block while \`${text(node.test, 50)}\` stays true.`);
        break;
      // try { } catch { }
      case 'TryStatement':
        addNote(sl, 1, 'Starts a try block: if anything inside throws an error, the program jumps to the catch block instead of crashing.');
        if (node.handler) addNote(node.handler.loc.start.line, 1, `The catch block: it runs only when the try block threw an error${node.handler.param ? `; the error is named \`${text(node.handler.param, 20)}\`` : ''}.`);
        if (node.finalizer) addNote(node.finalizer.loc.start.line, 1, 'The finally block: it runs every time, whether or not an error happened (used for clean-up).');
        break;
      // return.
      case 'ReturnStatement':
        addNote(sl, 1, node.argument ? `Returns ${valueWords(node.argument)} to whoever called this function, and stops the function.` : 'Stops the function here and returns nothing.');
        break;
      // throw.
      case 'ThrowStatement':
        addNote(sl, 1, `Throws ${valueWords(node.argument)} as an error. Normal execution stops and the error travels up to the nearest catch.`);
        break;
      // x = y.
      case 'AssignmentExpression':
        addNote(sl, 2, `Sets \`${text(node.left, 45)}\` to ${valueWords(node.right)}.`);
        break;
      // i++.
      case 'UpdateExpression':
        addNote(sl, 2, `Changes \`${text(node.argument, 30)}\` by one (${node.operator}).`);
        break;
      // await x.
      case 'AwaitExpression':
        addNote(sl, 2, `Waits here until ${text(node.argument, 55)} has finished (await), then continues with its result.`);
        break;
      // new X().
      case 'NewExpression':
        addNote(sl, 3, `Makes a new \`${text(node.callee, 30)}\` object.`);
        break;
      // f(x).
      case 'CallExpression': {
        // The callee as text.
        const callee = text(node.callee, 45);
        // Hook calls are saved.
        if (/^use[A-Z]/.test(callee)) hooks.push({ name: callee, line: sl });
        // The note. A call whose value is stored, awaited or returned is already described by that statement, so it gets no note of its own.
        const covered = parent && ['VariableDeclarator', 'AwaitExpression', 'ReturnStatement'].includes(parent.type);
        // Write the note for a call that does something on its own line.
        if (!covered && callee !== 'require' && callee !== 'useState') addNote(sl, 3, `Calls \`${text(node, 70)}\`.`);
        break;
      }
      // () => ...
      case 'ArrowFunctionExpression': case 'FunctionExpression':
        // A function that is not the value of a declaration or a property is a callback.
        if (!(parent && (parent.type === 'VariableDeclarator'))) addNote(sl, 3, `${node.async ? 'An async ' : 'A '}function (${paramsText(node)}) used as a value${parent && parent.type === 'CallExpression' ? ' passed to the call (a callback: the call runs it when needed)' : ''}.`);
        break;
      // { key: value }.
      case 'ObjectProperty':
        if (node.value && !['ArrowFunctionExpression', 'FunctionExpression'].includes(node.value.type)) addNote(sl, 4, `Field \`${text(node.key, 30)}\` is set to ${valueWords(node.value)}.`);
        else if (node.value) addNote(sl, 4, `Field \`${text(node.key, 30)}\` holds ${valueWords(node.value)} (${paramsText(node.value)}).`);
        break;
      // ...x.
      case 'SpreadElement': case 'JSXSpreadAttribute':
        addNote(sl, 4, `Copies everything inside \`${text(node.argument, 35)}\` in at this point (the spread \`...\`).`);
        break;
      // a ? b : c.
      case 'ConditionalExpression':
        addNote(sl, 3, `Picks one of two values: when \`${text(node.test, 45)}\` is true the first is used, otherwise the second.`);
        break;
      // a && b.
      case 'LogicalExpression':
        addNote(sl, 4, node.operator === '&&' ? `Shows or uses the right side only when \`${text(node.left, 40)}\` is true.` : node.operator === '||' ? `Uses \`${text(node.left, 40)}\`, or the right side when that is empty or false.` : `Uses \`${text(node.left, 40)}\`, or the right side only when that is null or undefined.`);
        break;
      // `text ${x}`.
      case 'TemplateLiteral':
        if (node.expressions.length) addNote(sl, 4, 'Builds a piece of text from a template: each ${...} is replaced by its value.');
        break;
      // <Tag ...>.
      case 'JSXElement': {
        // The tag name.
        const name = text(node.openingElement.name, 40);
        // Remember it.
        jsxTags.add(name);
        // The props named on the tag.
        const props = node.openingElement.attributes.filter((a) => a.type === 'JSXAttribute').map((a) => a.name.name);
        // Lower-case tags are web (HTML) elements; capitalised ones are components.
        const kind = /^[a-z]/.test(name) ? 'a web (HTML) element' : 'a component';
        // Where the opening tag lives.
        const line = node.openingElement.loc.start.line;
        // The note.
        addNote(line, 2, `Draws ${kind}, \`<${name}>\`${node.openingElement.selfClosing ? ' (a self-closing tag: no children)' : ''}${props.length && props.length <= 6 ? `, with the props ${props.join(', ')}` : props.length ? `, with ${props.length} props` : ''}.`);
        break;
      }
      // prop="x" on its own line.
      case 'JSXAttribute':
        addNote(sl, 4, `Prop \`${node.name.name}\` is set to ${node.value ? (node.value.type === 'JSXExpressionContainer' ? valueWords(node.value.expression) : valueWords(node.value)) : 'true (it was written without a value)'}.`);
        break;
      // { expression } inside JSX.
      case 'JSXExpressionContainer':
        if (parent && parent.type === 'JSXElement') addNote(sl, 3, `Puts the value of \`${text(node.expression, 55)}\` into the screen at this point.`);
        break;
      // Anything else needs no note.
      default:
        break;
    }
  });

  // Work out, for every line, whether it holds only a comment, and what trailing comment a code line carries.
  const commentOnly = new Set();
  // Trailing comment text of code lines, keyed by line number.
  const trailing = {};
  // Look at every comment the parser found.
  for (const c of ast.comments) {
    // First and last line of the comment, and the columns where it starts and ends.
    const sl = c.loc.start.line;
    // Last line.
    const el = c.loc.end.line;
    // Start column.
    const sc = c.loc.start.column;
    // End column.
    const ec = c.loc.end.column;
    // Go through the lines the comment spans.
    for (let l = sl; l <= el; l += 1) {
      // The text of this line.
      const t = lines[l - 1];
      // The part before the comment on its first line (a "{" may sit there for comments inside JSX).
      const before = l === sl ? t.slice(0, sc).trim() : '';
      // The part after the comment on its last line (a "}" may close a JSX comment).
      const after = l === el ? t.slice(ec).trim() : '';
      // The line holds nothing but the comment when nothing real sits before or after it.
      const only = ['', '{'].includes(before) && ['', '}'].includes(after);
      // Remember comment-only lines.
      if (only) commentOnly.add(l);
      // A comment that sits after code on the same line is a trailing comment.
      else if (l === sl && before !== '' && before !== '{') trailing[l] = c.value.trim();
    }
  }

  // Build the per-line answer.
  const perLine = [];
  // Go through every line.
  lines.forEach((content, index) => {
    // The line number.
    const n = index + 1;
    // The notes that start here, most useful first.
    const notes = (starts[n] || []).sort((a, b) => a.priority - b.priority).map((x) => x.note);
    // Remove repeated notes and keep at most four.
    const unique = [...new Set(notes)].slice(0, 4);
    // The things that close here: the biggest first, at most two, and only closers that began on an earlier line.
    const closers = (ends[n] || []).filter((c) => c.startLine < n).sort((a, b) => b.size - a.size).slice(0, 2).map((c) => `Closes the ${c.label} that opened on line ${c.startLine}.`);
    // The line's own record.
    perLine.push({ n, text: content, comment: commentOnly.has(n), commentText: commentOnly.has(n) ? content.trim().replace(/^\*\/\}?$/, '').replace(/^\{?\s*(\/\/|\/\*+|\*)\s?/, '').replace(/\s*\*\/\}?$/, '') : '', trailing: trailing[n] || '', blank: content.trim() === '', notes: unique, closers, stmtStart: stmtStart[n] || null });
  });

  // Hand back everything.
  return { file, lineCount: lines.length, lines: perLine, functions, imports, hooks, states, exports: exportsList, jsxTags: [...jsxTags] };
}

// Analyse every file in the list.
const result = {};
// One file at a time.
for (const file of fileList) {
  // Only JavaScript and JSX files go through the parser; CSS and HTML are handled by the builder.
  if (/\.(js|jsx)$/.test(file)) result[file] = analyse(file);
}
// Write the answer.
fs.writeFileSync(outFile, JSON.stringify(result));
// Say how many files were analysed.
console.log(`analysed ${Object.keys(result).length} files`);
