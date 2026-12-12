# iPhone / iPad Home Screen widget

Apple only lets widgets live in their own Xcode "extension" target, which has to be added once in Xcode on a Mac.

1. `cd native && npx cap sync ios && npx cap open ios`
2. In Xcode: **File → New → Target… → Widget Extension**. Name it `PufflingWidget`. Uncheck "Include Live Activity" and "Include Configuration App Intent". Click Finish (and "Activate" if asked).
3. Select the new `PufflingWidget` target → **General** → set **Minimum Deployments** to **iOS 15.0**.
4. Delete the Swift files Xcode generated in the `PufflingWidget` folder (keep `Info.plist` and `Assets.xcassets`), then drag **`PufflingWidget.swift`** from this folder into it (target: PufflingWidget only).
5. **Signing & Capabilities**, for **both** the `App` target and the `PufflingWidget` target: pick your team, click **+ Capability → App Groups**, and add **`group.com.zibblezabble.puffling`**.
6. Run on a phone, open Puffling once, then long-press the Home Screen → **+** → Puffling.

The game shares the active pet (name, mood, picture, and when it will get hungry or bored) through that App Group. The widget updates itself at those times, so it says "I'm hungry!" even if the game is closed.
