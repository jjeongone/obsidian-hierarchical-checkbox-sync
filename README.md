# Hierarchical Checkbox Sync
Pairs cleanly with Minimal theme but works anywhere; continuously mirrors parent checkbox state with its children.

## Features
Watches active Markdown files and updates only affected lines, preserving undo history and cursor.
Handles unlimited nesting, tabs/spaces, and mixed checkbox symbols ([x], [X], [/], [ ]).

Applies your three rules: all children checked → parent [x]; mixed checked/partial → parent [/]; all unchecked → parent [ ].

## Installation
- Copy this folder into .obsidian/plugins/hierarchical-checkbox-sync.
- In Obsidian Settings → Community Plugins, disable Safe Mode if needed, then enable “Hierarchical Checkbox Sync”.
- Reload Obsidian if it doesn’t appear immediately.

## Usage
- Open any note with nested lists in edit or reading mode.
- Check/uncheck child items; parents update automatically after a short debounce (≈200 ms).
- Works for bullets beginning with -, *, or +; indentation depth defines hierarchy.
  
## Configuration
No settings UI yet; defaults assume [ ], [x], [/]. Adjust computeUpdates if you need custom symbols.

## Known Limitations
Currently ignores checkboxes embedded in tables or callouts.
If multiple panes edit the same file simultaneously, updates follow the active pane.
