# Navigation invariant

For all WayYaam roles, Back restores the exact previous UI entry (A → B → C → B → A), including tab, filter, selection and scroll. See `docs/navigation/back-navigation.md` for the architecture and test matrix.

- Use `useExactBack` for routed Back and `useBackAction` for reusable local controls, with a safe direct-entry fallback.
- Use `useHistoryViewState` for local screens, tabs and overlays that are navigation steps. Batch related setters into one transition.
- Use `useEntrySnapshotState` for filters, search and anchored-category observers. Scrolling/typing must not create history entries.
- Use `useViewNavigate` when local UI changes and a route/query change happen in the same action.
- Preserve role, verified account and establishment isolation. Restored UI state never grants access; retain authorization gates around restored panels.
- Never introduce blind `navigate(-1)` outside the central journal, use history length as proof of app provenance, or replace an ordinary forward transition with a fixed parent.
- Back does not undo submitted business operations. Preserve payment, QR, dispatch and authorization gates. Pagination and explicitly named destinations keep their own semantics.
- Exercise the actual visible control and browser Back/Forward at 319px, nested paths, delayed rendering, refresh, direct entry and unavailable storage. Run the existing release checks; do not claim every role is fixed from a client-only test.

## New admin screens

- Register top-level admin sections inside `PlatformAdminApp`; the shell supplies Back automatically. Use `platform-page` and `platform-page-head` for the screen and its title/actions. Never add a second route Back inside the page.
- For a local detail or editor, use `PageBackButton` with `local` and `useBackAction`, or reuse `PlatformInnerHeader`. The shell hides its own arrow while that local control is visible. Direct entry falls back inside the same role.
- Use one clear page heading. Keep words intact; switch text-plus-icon actions to a labelled square icon when space runs out. Icon-only controls need an accessible name, a centered icon and a 44×44 px target. Reuse the admin form, card and button styles instead of copying a new set.
- Use a real button for actions and a link for destinations. A disclosure names what it opens and exposes expanded state; use native controls for selects. Keep legal confirmation and account permissions explicit.
- Check at 319 px and desktop width with long names, loading, empty/error states and keyboard navigation. For an A → B → Back flow, verify the original filters and scroll as well as the route.

## Establishment settings

Use `SettingsWorkspace` for owner settings in both cabinet entry points. Preserve the shared desktop navigation and mobile section selector. New forms must fit 319px and desktop widths, keep icon targets at least 44px, expose accessible labels and await asynchronous saves before reporting success or leaving the editor. Only expose fields supported by the persisted model/API. Do not add fixed 420px page caps or decorative drag handles without a working interaction.
