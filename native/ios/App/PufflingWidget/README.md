# Pufflings Home Screen widget (iPhone and iPad)

The widget target is already in the Xcode project. To build:

1. `cd native && npm install && npx cap sync ios && npx cap open ios`
2. In Xcode, select the **App** target → **Signing & Capabilities** → pick your Team (Zibble Zabble LLC). Do the same for the **PufflingWidget** target.
3. Both targets already ask for the App Group `group.com.zibblezabble.puffling` (in `App/App.entitlements` and `PufflingWidget/PufflingWidget.entitlements`). With automatic signing, Xcode registers it for you the first time. If it shows a red error under App Groups, click the group's checkbox or "Try Again".
4. Plug in a phone, pick it at the top, press ▶︎. Open Pufflings once, then long-press the Home Screen → **+** (or Edit → Add Widget) → Pufflings.

The game shares the active pet (name, mood, picture, and when it will get hungry or bored) through that App Group. The widget changes its message at those times, so it says "I'm hungry!" even when the game is closed.
