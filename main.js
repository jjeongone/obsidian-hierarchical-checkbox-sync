const { Plugin, MarkdownView } = require('obsidian');

module.exports = class HierarchicalCheckboxSync extends Plugin {
  async onload() {
    this.isApplying = false;
    this.pendingPath = null;
    this.pendingTimeout = null;

    this.app.workspace.onLayoutReady(() => {
      this.scheduleSync(this.app.workspace.getActiveFile()?.path ?? null);
    });

    this.registerEvent(
      this.app.metadataCache.on('changed', (file) => {
        if (this.isApplying || !file) {
          return;
        }
        const active = this.app.workspace.getActiveFile();
        if (active && active.path === file.path) {
          this.scheduleSync(file.path);
        }
      })
    );

    this.registerEvent(
      this.app.workspace.on('active-leaf-change', () => {
        const active = this.app.workspace.getActiveFile();
        if (active) {
          this.scheduleSync(active.path);
        }
      })
    );
  }

  onunload() {
    if (this.pendingTimeout) {
      window.clearTimeout(this.pendingTimeout);
      this.pendingTimeout = null;
    }
  }

  scheduleSync(path) {
    if (this.isApplying) {
      return;
    }

    this.pendingPath = path ?? null;
    if (this.pendingTimeout) {
      window.clearTimeout(this.pendingTimeout);
    }

    this.pendingTimeout = window.setTimeout(() => {
      this.pendingTimeout = null;
      this.syncActiveFile();
    }, 200);
  }

  async syncActiveFile() {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view || !view.file) {
      return;
    }

    if (this.pendingPath && view.file.path !== this.pendingPath) {
      return;
    }

    const editor = view.editor;
    if (editor) {
      await this.syncViaEditor(editor);
    } else {
      await this.syncViaFile(view.file);
    }
  }

  async syncViaEditor(editor) {
    const lineCount = editor.lineCount();
    const lines = [];
    for (let i = 0; i < lineCount; i++) {
      lines.push(editor.getLine(i));
    }

    const updates = this.computeUpdates(lines);
    if (!updates.size) {
      return;
    }

    this.isApplying = true;
    try {
      updates.forEach((newLine, lineNumber) => {
        if (editor.getLine(lineNumber) !== newLine) {
          editor.setLine(lineNumber, newLine);
        }
      });
    } finally {
      this.isApplying = false;
    }
  }

  async syncViaFile(file) {
    const original = await this.app.vault.read(file);
    const lines = original.split(/\r?\n/);
    const updates = this.computeUpdates(lines);
    if (!updates.size) {
      return;
    }

    this.isApplying = true;
    try {
      const newline = original.includes('\r\n') ? '\r\n' : '\n';
      await this.app.vault.modify(file, lines.join(newline));
    } finally {
      this.isApplying = false;
    }
  }

  computeUpdates(lines) {
    const nodes = [];
    const stack = [];
    const regex = /^(\s*)([-*+])\s+\[([ xX/])\]/;

    for (let lineNumber = 0; lineNumber < lines.length; lineNumber++) {
      const line = lines[lineNumber];
      const match = line.match(regex);
      if (!match) {
        continue;
      }

      const indent = this.measureIndent(match[1]);
      while (stack.length && stack[stack.length - 1].indent >= indent) {
        stack.pop();
      }

      const node = {
        line: lineNumber,
        indent,
        state: this.normalizeState(match[3]),
        children: [],
        parent: stack.length ? stack[stack.length - 1] : null,
      };

      if (node.parent) {
        node.parent.children.push(node);
      }

      nodes.push(node);
      stack.push(node);
    }

    const updates = new Map();
    const updateRegex = /^(\s*[-*+]\s+\[)[ xX/](\])/;

    const propagate = (node) => {
      if (!node.children.length) {
        return node.state;
      }

      const childStates = node.children.map((child) => propagate(child));
      let desired;
      if (childStates.every((state) => state === 'x')) {
        desired = 'x';
      } else if (childStates.every((state) => state === ' ')) {
        desired = ' ';
      } else {
        desired = '/';
      }

      if (node.state !== desired) {
        const currentLine = lines[node.line];
        const replaced = currentLine.replace(updateRegex, `$1${desired}$2`);
        if (replaced !== currentLine) {
          lines[node.line] = replaced;
          updates.set(node.line, replaced);
        }
        node.state = desired;
      }

      return node.state;
    };

    nodes
      .filter((node) => !node.parent)
      .forEach((root) => {
        propagate(root);
      });

    return updates;
  }

  measureIndent(whitespace) {
    if (!whitespace) {
      return 0;
    }

    let count = 0;
    for (const char of whitespace) {
      if (char === '\t') {
        count += 4;
      } else if (char === ' ') {
        count += 1;
      }
    }
    return count;
  }

  normalizeState(value) {
    if (!value) {
      return ' ';
    }
    const lower = value.toLowerCase();
    if (lower === 'x') {
      return 'x';
    }
    if (lower === '/') {
      return '/';
    }
    return ' ';
  }
};
