# F Prime Topology Viewer

Shows an F Prime topology as a diagram you can zoom from logical groups down to
components and ports, and compares the topology against any git revision.

## Use

The project must have been generated (`fprime-util generate`).

- **Visualize Topology**: right-click a deployment folder in the Explorer, or run
  *F Prime: Visualize Topology* from the Command Palette.
- **Compare Topology with Git Revision…**: the same places; pick a branch, tag or commit
  to compare the working tree against. When the quick comparison cannot handle the
  change (modules or generated files added, removed or moved), it offers **Generate That
  Revision**: the revision is checked out in a folder of its own and
  `fprime-util generate` is run there. That is slow the first time and quick afterwards.
  `fprimeViz.generateCommand` sets the command when a project needs more than a generate.
  The checkout is kept for next time; *F Prime: Remove Generated Revision Checkouts*
  deletes it.
- **Open source**: in the details panel, click a location or a *source* link. Ctrl-click
  (Cmd-click on macOS) a component, group or connection in the diagram to jump straight
  to where it is declared.
- **Custom view**: the **View** tab, or **Show only this** in the details panel, limits
  the diagram to the components you choose. Shift-click selects several.
- **Open in browser**: the button in the diagram's header, or in the panel's title bar,
  opens the same diagram (and custom view) in a browser window, with more room.
- **Coding agents**: with the `fprime-viz mcp` server registered (see the main README),
  an agent such as Claude Code can open a diagram in this panel, change its view, and
  ask what you have on screen or selected. For that the extension listens on this
  machine only (127.0.0.1), and requests must carry a token that only programs running
  as you can read (`~/.cache/fprime-viz/editors`).
- **Refresh**: the refresh button in the panel's title bar reads the project again.

## Needs

Nothing else on Linux x86-64 (WSL included) and on Macs with Apple silicon: JPL's FPP
compiler is bundled as a native program for those. On any other machine it runs on Java
23 or newer; if that is not on the PATH, set `fprimeViz.javaHome` in the settings.

On Windows, use it in a WSL window: install the extension while connected to WSL.

Messages from the tool, including warnings, are in the *F Prime Topology* output channel.
