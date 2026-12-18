# fprime-viz

A topology viewer for [F Prime](https://github.com/nasa/fprime) with two things the
stock visualizer lacks:

- **Logical zoom.** Zoomed out, the system is a handful of logical groups with bundled
  connections. Zooming in on a group opens it into its components, then into ports and
  individual connections, then into port types.
- **Comparison view.** Two versions of a system are drawn as one picture with added,
  removed and changed elements marked, a change list that jumps to each change, and a
  Markdown summary for pull requests.

## Install the VS Code extension

Six steps, each one command to paste into a terminal. **On Windows, do all of this in a
WSL terminal**, so everything lands on the WSL side with your project.

**1. Clone the repository**

```sh
git clone https://github.com/JamesHollyer/fprime-viz.git ~/fprime-viz
```

**2. Check out the `release` branch** (it holds the ready-built extension; `main` is the source)

```sh
git -C ~/fprime-viz checkout release
```

**3. Install the extension into VS Code**

```sh
~/fprime-viz/bin/install-vscode-extension
```

If it says the `code` command was not found: in VS Code open *Extensions › … › Install
from VSIX…* and choose `~/fprime-viz/fprime-viz.vsix`.

**4. Install Java: usually not needed.** On Linux x86-64 (which includes WSL) and on
Macs with Apple silicon the release runs JPL's FPP compiler as a native program, so
skip this step. On any other machine it needs Java 23 or newer. No administrator rights
needed, and the tool finds it in `~/.local/jdk` by itself:

```sh
mkdir -p ~/.local/jdk && curl -L "https://api.adoptium.net/v3/binary/latest/25/ga/linux/x64/jdk/hotspot/normal/eclipse" | tar -xz -C ~/.local/jdk
```

On a Mac with Apple silicon, replace `linux/x64` with `mac/aarch64`.

**5. Install Node.js** (18 or newer; the extension itself does not need it, the
`fprime-viz` command and the [agent connection](#using-it-from-a-coding-agent-mcp) do):

```sh
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash && . ~/.nvm/nvm.sh && nvm install 22
```

**6. Reload VS Code and use it.** Run *Developer: Reload Window* from the Command
Palette, then right-click a deployment folder in the Explorer and choose **Visualize
Topology**. The project needs nothing new, only its usual `fprime-util generate`.

**To update later:**

```sh
git -C ~/fprime-viz pull && ~/fprime-viz/bin/install-vscode-extension
```

The extension also adds *Compare Topology with Git Revision…*, shows the diagram in an
editor panel, and opens the `.fpp` source of whatever you click; see
[vscode/README.md](vscode/README.md).

## Other ways to install

For the command-line tool on its own. Either way the project you view needs nothing new:
only its usual `fprime-util generate`.

**A packaged release** needs nothing compiled or downloaded on the machine that uses it.
It comes as a tarball, or straight from git (below):

| Needs | Version | Why |
|---|---|---|
| Node.js | 18 or newer | Runs the command-line tool and serves the viewer |
| Java | 23 or newer, on some machines only | Runs JPL's FPP compiler, which reads the FPP files. Not needed on Linux x86-64 (WSL included) or on Macs with Apple silicon: the release has a native build of the compiler for those |
| A browser | any current one | Shows the viewer; it is served from your own machine only |

```sh
tar -xzf fprime-viz-<version>-fpp<fpp version>.tar.gz
fprime-viz-<version>-fpp<fpp version>/bin/fprime-viz view path/to/MyProject/MyDeployment
```

The release name carries the FPP version it was built for (`fpp4.0.0a2`). It should match
the `fprime-fpp` line in the `requirements.txt` of the F Prime version your project
uses; the tool warns if it does not. On Ubuntu and WSL the packaged Node is often too
old: Node from [nodejs.org](https://nodejs.org) or `nvm` works without administrator
rights. Where Java is needed, a JDK from [Adoptium](https://adoptium.net) unpacked
anywhere, with `FPP_JAVA_HOME` pointing at it, does too.

The native compiler needs glibc 2.35 or newer on Linux (Ubuntu 22.04 and later). To run
the Java one regardless, set `FPP_TO_MODEL_JVM=1`.

**Straight from git.** The `release` branch of this repository holds the same package,
so a clone of that branch runs as it is, and `git pull` updates it:

```sh
git clone -b release <repository url> fprime-viz
fprime-viz/bin/fprime-viz view path/to/MyProject/MyDeployment
```

**As a git submodule of an F Prime project**, so that everyone on the project uses the
same version of the tool:

```sh
# Once, in the project
git submodule add -b release <repository url> tools/fprime-viz
git commit -m "Add the fprime-viz topology viewer"

# Everyone else, after pulling that commit
git submodule update --init tools/fprime-viz
tools/fprime-viz/bin/fprime-viz view MyDeployment

# To move the project to a newer version of the tool
git submodule update --remote tools/fprime-viz
git commit -am "Update fprime-viz"
```

Use the `release` branch for this, not `main`: `main` is the source and does not run
until it is built. The tool is not part of the F Prime build; it only has to be checked
out.

**The VS Code extension** is the `fprime-viz.vsix` file on the same `release` branch; see
[Install the VS Code extension](#install-the-vs-code-extension) above. From the source,
`tools/package-vscode.sh` writes the same file.

**From this repository**, to build a release for another FPP version or to work on the
tool, see [Building](#building).
A release is published to the `release` branch with `tools/publish-release.sh`, and then
as GitHub releases (`v<version>`, and `latest`, which always holds the newest) with
`tools/publish-github-release.sh`.

## Quick start

```sh
# View a deployment of an F Prime project
tools/bin/fprime-viz view path/to/MyProject/MyDeployment

# Compare the deployment as it is now against a git revision
tools/bin/fprime-viz diff --base main path/to/MyProject/MyDeployment

# Only what the current branch changes, even if main has moved on since it branched
tools/bin/fprime-viz diff --since main path/to/MyProject/MyDeployment

# When the change adds, removes or moves modules, or the build generates FPP files:
# check the old revision out in a folder of its own and generate it there
tools/bin/fprime-viz diff --since main --full path/to/MyProject/MyDeployment

# The same comparison as Markdown, for a pull request
tools/bin/fprime-viz summary --base main path/to/MyProject/MyDeployment

# Compare two checkouts, two projects, or two exported models
tools/bin/fprime-viz diff testbed/kestrel/Kestrel testbed/kestrel-next
```

`view` and `diff` also accept model files written by `fprime-viz export`.

**Comparing with a git revision** has a quick way and a full way. The quick way applies
the current build's list of files to the old revision, which needs no second build but
cannot know what the old revision's build would have listed or generated. When that
fails, the tool says so, and `--full` does it properly: the revision is checked out
under `~/.cache/fprime-viz/worktrees` (one checkout per repository, reused), its
submodules are updated, and `fprime-util generate` is run there with the F Prime tools
that generated the current build. That takes as long as a generate the first time;
comparing with the same revision again is quick. If the project needs more than a
generate before its FPP files exist, pass `--generate-command "<command>"`.
`fprime-viz clean` removes the kept checkout for the repository you are in, and
`fprime-viz clean --all` removes them all.

## Pointing it at a project

Give it a directory inside an F Prime project that has been generated
(`fprime-util generate`): the deployment's directory, or the project root. The project
does not need to be built.

The FPP files are found the way `fprime-util visualize` finds them, through the
project's build cache (`build-fprime-automatic-<platform>`). When it generates a
project, the F Prime build writes down, for every module, the FPP files the module owns
and every FPP file those depend on. The viewer reads those lists for the modules under
the directory you gave and hands exactly those files to the FPP compiler. So it sees what
the build sees:

- components from anywhere the build takes them: the project, shared component folders,
  libraries, the framework;
- the project's configuration overrides in place of the defaults;
- nothing from other projects in the same repository.

Things to know:

- **After adding or removing FPP files, run `fprime-util generate` again**, as for a
  build. The viewer says so when it sees FPP files beside the deployment's files that the
  build does not know, or a configuration override edited since the last generate.
- **Several deployments** under one directory: pass `--deployment <name>`.
- **Several build caches** (one per platform): `native` is used unless you pass
  `--build <platform>`.
- **`--base <git-ref>`** has no build cache for the old revision, so its file list is
  derived from the current one: each file as it was at that revision, minus files that
  did not exist yet, plus FPP files deleted since that sat beside the build's files. If
  whole modules were added, removed or moved between the two, compare two working trees
  instead (`git worktree add ../base <ref>`, generate there, then `diff ../base/... .`).
  Files in git submodules (usually the framework) are read as they are now; the viewer
  warns if the revision pins a different submodule commit.
- **A directory with no build cache** (plain `.fpp` files, like `testbed/heron`) is
  scanned for `.fpp` files, with the framework added from `--fprime`, `$FPRIME_ROOT` or
  `upstream/fprime`.

The exporter is built on JPL's FPP compiler and must match the FPP version the project
uses. It warns on a mismatch and prints the command to rebuild it:
`tools/build-exporter.sh --project path/to/MyProject`.

## Using it from a coding agent (MCP)

`fprime-viz mcp [deployment-dir]` is a [Model Context Protocol](https://modelcontextprotocol.io)
server. It lets an agent such as Claude Code read the topology and put the relevant part
of it on your screen, so you can ask "show me how a fault gets from the IMU to safing" or
"what does the component I have selected talk to?".

Register it in the project's `.mcp.json` (Claude Code asks once whether to trust it):

```json
{
  "mcpServers": {
    "fprime-viz": {
      "command": "tools/fprime-viz/bin/fprime-viz",
      "args": ["mcp", "MyDeployment"]
    }
  }
}
```

`command` is where this tool is (here, a clone or submodule at `tools/fprime-viz`) and the
folder after `mcp` is the deployment used when the agent names none; a project with
several deployments can leave it at the one used most, and the agent passes another
folder when asked about another deployment.

| Tool | What the agent gets |
|---|---|
| `topology_overview` | Component count, groups and subtopologies (nested), connection layers |
| `list_components` | Instances with type, kind and group; filter by text or group |
| `describe_component` | One instance: type, group, where it is declared, each port and what it connects to |
| `show_topology` | Shows a diagram: chosen components and groups (a custom view), with neighbours, detail level, a selection and extra layers |
| `current_view` | What the open diagram shows: the custom view, what is selected, detail level, layers |
| `show_changes` | What changed between two git revisions, as a list and as the comparison diagram: one commit, a branch or pull request against where it left its target branch, or any revision against the files as they are |

Where the diagram appears: in the fprime-viz panel of the VS Code window that has the
project open, when the extension is installed there (it opens a panel beside the chat
if there is none); otherwise in a browser window served from this machine. A diagram
that is already open is changed in place. `current_view` also sees a panel you opened
yourself, so you can select components in the diagram and ask about them. `--no-open`
stops the server opening browser windows.

"Show me what this commit changed" and "show me what this pull request changes" go
through `show_changes`. The agent finds the commit or branch names with git, and for a
pull request compares its branch with the point where it left the target branch, so
later work on the target does not show up as changes. Only the topology is compared
(instances, ports, connections). When the build generates FPP files, or modules were
added or moved, the quick comparison can fail; the agent is then told to ask again with
`generate`, which checks each revision out and runs `fprime-util generate` there (as
`--full` does; minutes the first time).

## Using the viewer

| Action | Effect |
|---|---|
| Scroll or pinch | Zoom. In **Auto** mode, detail follows the zoom level |
| Drag | Pan |
| Click | Select a component, group or connection and show its details |
| Double-click a group | Open or close it, and keep it that way |
| Double-click a component | Show its ports, or hide them again, leaving the components around it as they are |
| Shift-click | Add a component or group to the selection, or take it out |
| Drag a component, a closed group, or an open group's title | Move it. Its lines follow, and the groups around it grow to keep holding it |
| `/` | Search for a component or group |
| `F` | Fit everything in view |
| `Esc` | Clear the selection |

The **Groups / Components / Ports** buttons fix the detail level for the whole system.
When groups are nested (a subtopology that contains other subtopologies), **Groups**
becomes **Groups 1 · 2 · 3**: each step opens one more level of nested groups without
showing any components. Components that an open group holds directly are drawn as one
**Other components** box; double-click it to see them.

Dragging is for arranging the picture by hand, for a screenshot or a meeting. A group's
frame cannot be pushed into a neighbouring group or component: the drag stops there,
as against a wall. Lines that follow a dragged node are redrawn simply and may cross
other things. The arrangement lasts until the diagram is laid out again (opening or
closing a group, another detail level, layers, a custom view); while it lasts, **Auto**
does not change detail with the zoom, and **Tidy layout** in the header lays everything
out afresh.

A **custom view** shows only the components you choose, for looking at one piece of
functionality without the rest. Tick components, groups or subtopologies in the **View**
tab, or select one or more in the diagram and choose **Show only this** (or **these**)
in the details panel. **Add neighbours** brings in whatever the chosen components are
connected to on the visible layers. A dashed mark such as `⇢4` on a component, group or
port counts its connections to components left out of the view; select it to see them
and click one to add it. **Show everything** in the header leaves the custom view.
`?view=Gnc,Eps.pdu` in the address opens the viewer on a custom view.

**Inputs left, outputs right** fixes every port to the conventional side. With it off
(the default), a port sits on the side its connections come from, which keeps lines
short and stops them looping around components. The choice is remembered.

The **Layers** tab shows or hides connections. Scheduling and the pattern connections
(commands, events, telemetry, time, health, parameters) are hidden at first because
they touch almost every component.

### Ports

The mark on a port tells its kind, by shape and colour:

| Mark | Port kind | What a call does |
|---|---|---|
| Teal circle | `async` input | Queued; handled later on the component's own thread |
| Dark square | `sync` input | Runs at once on the caller's thread |
| Pink diamond | `guarded` input | Runs on the caller's thread, holding the component's lock |
| Dashed triangle | Special port | Commands, events, telemetry, time, parameters, data products |
| Small hollow square | Output | Depends on the input it is connected to |

Double-click a component to see its ports without opening everything around it. When
two or more of its ports run the same way to one neighbour that shows no ports, their
lines leave the ports, meet beside the component and go on as one line. Outputs and
inputs are never joined into the same line.

### Topology ports

A subtopology can declare ports of its own (`port cycleIn = gncRateGroup.CycleIn`), and
connections written through them are drawn that way. Each topology port in use is a
named dot on the border of its subtopology:

- **Closed subtopology:** the dots sit in rows under the title, and each line from
  outside ends at the dot of the topology port it uses.
- **Open subtopology:** the dots sit on the frame. The outside line runs to the dot and
  the inside line runs on from it to the component, so every connection through one
  topology port meets at its dot.

A dot is placed on the side its outside peers are on. Hover over it for the component
port behind it, its type and its comment. Selecting a component or a line highlights
the whole path through the dots. Connections that reach into a subtopology without a
topology port are drawn as before, and groups that are not subtopologies have no dots.

### Detail levels

| Level | Boxes | Lines |
|---|---|---|
| Groups | Logical groups | One per pair of groups, with a count |
| Components | Components, no ports | One per pair of components, with a count |
| Ports | Components with ports | One per connection |
| Port detail | Ports with kind and type | One per connection |

## Groups

Groups come from three sources, in priority order:

1. **Subtopologies** in the FPP model.
2. **Rules** in a groups file, for components declared directly in the deployment.
3. **Heuristics** for the rest: project components are grouped by module, then drivers
   and services join the group they mostly connect to.

A groups file is YAML. `fprime-viz` picks up `<Deployment>.viz.yaml` from the project
directory, or takes one with `--groups`. See `testbed/kestrel/Kestrel.viz.yaml`. The
**Groups** tab downloads the current grouping as a starting point.

```yaml
version: 1
groups:
  - name: Thermal
    match:
      - component: "Thermal.*"   # component type
      - "heater*Gpio"            # instance name
      - connectedTo: thermistorBank
    groups:
      - name: Heaters
        match: ["heater*"]
auto: true                       # group leftovers automatically
```

## Hosting versions for a team

`fprime-viz host` keeps topology versions on a server: every deployment of each commit
that is uploaded, searchable by commit, branch, tag, message, author and deployment. Anyone
with a browser picks a version to view, or two to compare, and gets the Markdown summary
of a comparison from the same page. The FPP work happens where the project is built: CI
exports a version file and uploads it, and the host only stores and serves JSON. The host
needs neither Java nor the project's sources, and it does not depend on an FPP version.

**Run it** with Docker, from a clone of this repository:

```sh
docker compose -f examples/hosting/docker-compose.yml up -d --build
```

It listens on port 8080 and keeps its data in the `fprime-viz-data` volume (one SQLite
file and one compressed file per version). Without Docker, `fprime-viz host --data <dir>`
does the same with Node 22.13 or newer.

**Export a version** in a generated F Prime project (`fprime-util generate`) whose working
tree is committed, with a release built for the project's FPP version:

```sh
cd testbed/kestrel
fprime-util generate
../../tools/bin/fprime-viz version . -o version.json
```

`fprime-viz version` finds every deployment in the build cache, exports each one, and
writes one version file with the repository, commit, branch, tags and commit message. It
warns when the exporter was built on another FPP version than the project uses. It refuses
a working tree with uncommitted changes, and FPP files the build uses that are not
committed. `--repo <name>` names the repository when origin is missing or should not be
used. A CI checkout is usually detached, so git cannot tell the branch there: pass it with
`--branch "$BRANCH"`.

**Upload it** by dropping the file on the host's page (its Upload button also shows how
to get the tool), or from CI:

```sh
curl --fail -H 'content-type: application/json' -H "Authorization: Bearer $FPVIZ_UPLOAD_TOKEN" \
  --data-binary @version.json http://localhost:8080/api/versions
```

A commit is stored once. Uploading a stored commit
again does not store the file again, but sets the branch to the uploaded one (when it
names one) and adds its tags.

**Comparing two different topologies.** Two picked versions are compared on one
deployment that both hold. Tick *Different deployments* to choose a deployment on each
side instead; with one version picked that holds several deployments, the same checkbox
compares two of them.
Components are matched by instance name. Deployments that are near copies of each other
usually sit in modules of their own (`Flight.rateGroup1` and `Sil.rateGroup1`), so names
that differ only by the deployment's module are treated as the same component; what has
no counterpart shows as added or removed. From the command line, the same comparison is
`fprime-viz diff <before> <after> --before-deployment <name> --deployment <name>`, where
`<before>` and `<after>` may be the same project or version file.

**Settings** (environment variables):

| Variable | Default | Meaning |
|---|---|---|
| `FPVIZ_UPLOAD_TOKEN` | none | When set, uploads need `Authorization: Bearer <token>`. Reading stays open |
| `FPVIZ_MAX_UPLOAD_MB` | 64 | Largest version file accepted |
| `PORT`, `FPVIZ_LISTEN` | 8080, 0.0.0.0 in the image | Where the host listens |

There is no login: put the host on a network you trust, or behind a reverse proxy that
adds one. Behind a proxy, give it `client_max_body_size` (nginx) at least as large as the
biggest version file.

**API**

| Request | Answer |
|---|---|
| `POST /api/versions` (body: a version file) | 201 with the version when the commit is new. 200 with `alreadyStored: true` when it is stored already (branch and tags updated). 400 with the reason when the body is not a version file |
| `GET /api/versions?q=&repo=&limit=&offset=` | Stored versions, newest commit first |
| `GET /api/versions/<id>/file` | The whole version file |
| `GET /c/<base>/<head>/<deployment>/summary.md` | The comparison as Markdown, for a pull request |
| `GET /c/<base>/<deployment>/<head>/<deployment>/summary.md` | The same for two different deployments; `<base>` and `<head>` may be one version |

`fprime-viz view`, `diff` and `summary` also read version files, so a version can be
looked at without a host.

## Building and running the Kestrel test system

`testbed/kestrel` is a complete F Prime project, not only a model: every component has a
C++ implementation with simulated hardware, so it builds, runs on a laptop and talks to
the F Prime ground data system (GDS). The S-band radio component carries the GDS link
over TCP.

One-time setup (Python 3.10 or newer):

```sh
python3 -m venv .venv
.venv/bin/pip install -r upstream/fprime/requirements.txt
```

Build and run:

```sh
source .venv/bin/activate
cd testbed/kestrel
fprime-util generate          # once, and again after adding or removing files
cd Kestrel
fprime-util build -j 8
fprime-gds --gui-port 5050    # macOS uses port 5000 for AirPlay; on Linux the default is fine
```

GDS opens in the browser. Things to try from its Commanding tab:

| Command | What happens |
|---|---|
| `Kestrel.modeManager.SET_MODE IMAGING` | Payload powers on, an image is taken every 5 s, compressed and stored as a data product |
| `Kestrel.modeManager.SET_MODE DOWNLINK` | X-band transmitter is powered and its amplifier warms up |
| `Kestrel.thermalController.SET_HEATER BATTERY, true` | Battery heater duty cycle climbs |
| `Kestrel.payloadManager.CAPTURE_NOW 10` | One image in any mode |

The spacecraft boots in SAFE, moves to DETUMBLE after 5 s and NOMINAL after 20 s.

## Layout of this repository

| Path | Contents |
|---|---|
| `exporter/` | `fpp-to-model`, a Scala tool on the FPP compiler library that writes the JSON model |
| `viewer/src/core/` | Comparison, grouping, visible-graph and layout logic (no browser needed) |
| `viewer/src/` | The browser app |
| `viewer/bin/fprime-viz.ts` | The command-line tool |
| `testbed/kestrel/` | A test system: an Earth-observation smallsat, 86 component instances |
| `testbed/heron/` | A larger test system: a fictional lunar lander, 120 instances, with a subtopology nested in another. Model only (FPP files, no C++) |
| `testbed/make-next.py`, `testbed/make-heron-next.py` | Build `kestrel-next` and `heron-next`, modified copies for exercising the comparison view |
| `tools/bin/` | Wrapper scripts |
| `tools/build-exporter.sh`, `tools/package.sh` | Build the exporter for an FPP version; package a release |
| `tools/build-native.sh` | Compile the exporter to a native program that needs no Java |
| `viewer/bin/discover.ts` | Finds a deployment's FPP files through the F Prime build cache |
| `viewer/bin/host.ts`, `viewer/hub.html` | The version host and its page |
| `viewer/bin/provenance.ts` | The repository, commit and branch a version file records |
| `Dockerfile`, `examples/hosting/` | The host's image and a compose file that runs it |
| `upstream/` | Clones of the F Prime repositories (not committed) |

## Building

Requirements: git, JDK 23 or newer, sbt, Node 22.18 or newer.

```sh
# The F Prime framework, for the test systems (the FPP compiler source is fetched by the next step)
mkdir -p upstream && git clone --recurse-submodules https://github.com/nasa/fprime.git upstream/fprime

# The exporter, built on the FPP compiler version that F Prime checkout uses.
# For a project on another version: tools/build-exporter.sh --project path/to/MyProject
tools/build-exporter.sh

# The viewer
(cd viewer && npm ci && npm run build)

# Run from the source tree...
tools/bin/fprime-viz view testbed/kestrel

# ...or package a release that runs with only Node
tools/build-native.sh               # optional: a native exporter for this machine
tools/build-native.sh --linux-x64   # optional: one for Linux x86-64, built in Docker
tools/package.sh
```

`tools/build-native.sh` compiles the exporter with GraalVM's `native-image`, the way
FPP's own tools are built, so that running it needs no Java. It needs GraalVM
(`FPP_GRAALVM_JAVA_HOME`, or unpacked under `~/.local/graalvm`); `--linux-x64` needs
only Docker, and is slow on a machine that is not x86-64 because it runs under
emulation. A release carries whichever native exporters have been built, and uses the
jar, with Java, on every other kind of machine. The launchers in the source tree do the
same.

Tests and their data:

```sh
python3 testbed/make-next.py
python3 testbed/make-heron-next.py
tools/bin/fprime-viz export testbed/kestrel -o models/base
tools/bin/fprime-viz export testbed/kestrel-next -o models/next
tools/bin/fprime-viz export testbed/heron -o models/heron
tools/bin/fprime-viz export testbed/heron-next -o models/heron-next
(cd viewer && npm test)
```

Where the exporter runs from its jar, Java is found through `FPP_JAVA_HOME`, then
`JAVA_HOME`, then a JDK under `~/.local/jdk`, then the `PATH`; the first that is version
23 or newer is used.

### Keeping up with FPP

The exporter (`exporter/`, one Scala file) uses JPL's FPP compiler as a library, the same
way JPL's own `fpp-to-layout` and `fpp-check` do. That keeps the viewer's picture
identical to what the build sees, and it means the exporter has to be rebuilt when a
project moves to a new FPP version:

- `tools/build-exporter.sh --project <dir>` builds against the version the project pins.
  Usually nothing else is needed.
- If JPL has changed the compiler's internal data structures, the exporter's source
  needs a matching edit before it builds. It reads about a dozen of them.
- `tools/bin/fpp.version` records the version built against, and `fprime-viz` warns when
  a project uses a different one.

## How it relates to the stock visualizer

`fprime-util visualize` runs `fpp-to-layout`, `fpl-layout` and `fprime-visual`. That
pipeline passes only instance names, port names and port numbers, so subtopologies,
component kinds and port types never reach the viewer. `fpp-to-model` exports the
resolved topology with all of that intact, and the viewer builds on it. ELK is still
used for layout.

## Licence

Apache 2.0, the same as F Prime; see `LICENSE` and `NOTICE`. The test systems under
`testbed/` are fictional spacecraft written for testing and do not describe any real
vehicle.
