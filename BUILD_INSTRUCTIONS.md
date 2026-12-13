# Build 2.2.0
From the root with Godot 4.7.2 and Node 20+ on PATH run bash tools/check.sh. Open build/PerfectOrder.html locally in a browser. The preview bundles 480 stages. Project Manager can import project.godot and F6 on game.tscn starts native play.
For Android install matching export templates and configure Android SDK and JDK paths following https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_android.html. Run godot --headless --import then godot --headless --export-debug Android build/PerfectOrder.apk after creating build/. The public PR job attempts the same export and signature verification. An exported debug package is for QA only. AAB and production keys are out of scope for the prototype.

## Parallel debug installation
The Android job also exports PerfectOrder-qa220.apk with package org.perfectorder.puzzleworld.qa220 and a separate save directory. Select that APK to keep older builds installed. It cannot read or migrate the other app’s private data. The original 0.1.1 and 0.1.2 test builds have different signing certificates. Avoid uninstalling the previous game if its progress matters. Production signing is out of scope.

## Optional art rebuild
With Blender 4.3.2 and @napi-rs/canvas 0.1.100 available run from the root
```
blender -b -t 8 -P tools/miniatures.py
node tools/skin.js
node tools/icons.js
bash tools/check.sh
cp build/PerfectOrder.html preview/
node tests/web.js --frames
mkdir -p build/audit
node tests/audit_canvas.js
cp build/audit/{07-hint,lang-ar,screen-240}.png screenshots/
```
