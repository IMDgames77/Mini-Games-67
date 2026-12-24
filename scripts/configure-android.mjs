import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const REQUIRED_PERMISSIONS = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.VIBRATE',
];

const LANDSCAPE_CONFIG_CHANGES =
  'orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode|navigation';

/**
 * @param {string} xml
 * @returns {string}
 */
export function patchAndroidManifestXml(xml) {
  let next = xml;

  // Ensure hardware acceleration on <application>
  if (/<application\b(?![^>]*android:hardwareAccelerated=)/.test(next)) {
    next = next.replace(/<application\b/, '<application\n        android:hardwareAccelerated="true"');
  }

  // Force landscape & immersive-safe configChanges on MainActivity
  next = next.replace(/<activity\b([\s\S]*?)>/g, (fullMatch, attrs) => {
    if (!attrs.includes('MainActivity')) return fullMatch;

    let patchedAttrs = attrs;
    if (/android:screenOrientation\s*=/.test(patchedAttrs)) {
      patchedAttrs = patchedAttrs.replace(
        /android:screenOrientation\s*=\s*"[^"]*"/,
        'android:screenOrientation="sensorLandscape"'
      );
    } else {
      patchedAttrs += '\n            android:screenOrientation="sensorLandscape"';
    }

    if (/android:configChanges\s*=/.test(patchedAttrs)) {
      patchedAttrs = patchedAttrs.replace(
        /android:configChanges\s*=\s*"[^"]*"/,
        `android:configChanges="${LANDSCAPE_CONFIG_CHANGES}"`
      );
    } else {
      patchedAttrs += `\n            android:configChanges="${LANDSCAPE_CONFIG_CHANGES}"`;
    }

    if (!/android:resizeableActivity\s*=/.test(patchedAttrs)) {
      patchedAttrs += '\n            android:resizeableActivity="false"';
    }

    return `<activity${patchedAttrs}>`;
  });

  // Ensure required permissions exist before </manifest>
  const missingPerms = REQUIRED_PERMISSIONS.filter((perm) => !next.includes(perm));
  if (missingPerms.length > 0 && next.includes('</manifest>')) {
    const lines = missingPerms
      .map((perm) => `    <uses-permission android:name="${perm}" />`)
      .join('\n');
    next = next.replace('</manifest>', `${lines}\n</manifest>`);
  }

  return next;
}

/**
 * @param {string} javaSrc
 * @returns {string}
 */
export function patchMainActivityJava(javaSrc) {
  if (javaSrc.includes('applyImmersiveFullscreen')) {
    return javaSrc;
  }

  const importsToEnsure = [
    'import android.os.Build;',
    'import android.os.Bundle;',
    'import android.view.View;',
    'import android.view.WindowManager;',
    'import androidx.core.view.WindowCompat;',
    'import androidx.core.view.WindowInsetsCompat;',
    'import androidx.core.view.WindowInsetsControllerCompat;',
  ];

  let next = javaSrc;
  const packageMatch = next.match(/^package\s+[^;]+;\s*/m);
  if (packageMatch) {
    const missingImports = importsToEnsure.filter((imp) => !next.includes(imp));
    if (missingImports.length > 0) {
      next = next.replace(
        packageMatch[0],
        `${packageMatch[0]}\n${missingImports.join('\n')}\n`
      );
    }
  }

  const immersiveMethods = `
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applyImmersiveFullscreen();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyImmersiveFullscreen();
        }
    }

    private void applyImmersiveFullscreen() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        View decorView = getWindow().getDecorView();
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), decorView);
        if (controller != null) {
            controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
            controller.hide(WindowInsetsCompat.Type.systemBars());
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
`;

  if (/public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{/.test(next)) {
    next = next.replace(
      /public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{/,
      `public class MainActivity extends BridgeActivity {\n${immersiveMethods}`
    );
  }

  return next;
}

/**
 * @param {string} stylesXml
 * @returns {string}
 */
export function patchStylesXml(stylesXml) {
  let next = stylesXml;
  next = next.replace(
    /(<style\s+name="AppTheme\.NoActionBarLaunch"[^>]*>)([\s\S]*?)(<\/style>)/,
    (full, openTag, body, closeTag) => {
      if (body.includes('windowFullscreen')) return full;
      return `${openTag}\n        <item name="android:windowFullscreen">true</item>\n        <item name="android:windowBackground">#0b1020</item>\n        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>${body}${closeTag}`;
    }
  );
  next = next.replace(
    /(<style\s+name="AppTheme\.NoActionBar"[^>]*>)([\s\S]*?)(<\/style>)/,
    (full, openTag, body, closeTag) => {
      if (body.includes('windowFullscreen')) return full;
      return `${openTag}\n        <item name="android:windowFullscreen">true</item>\n        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>${body}${closeTag}`;
    }
  );
  return next;
}

/**
 * @param {string} javaRoot
 * @returns {string | null}
 */
function findMainActivityJava(javaRoot) {
  if (!fs.existsSync(javaRoot)) return null;
  const stack = [javaRoot];
  while (stack.length > 0) {
    const dir = stack.pop();
    if (!dir) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.name === 'MainActivity.java') {
        return fullPath;
      }
    }
  }
  return null;
}

/**
 * @param {string} [projectRoot]
 */
export function configureAndroidProject(projectRoot = process.cwd()) {
  const androidAppDir = path.join(projectRoot, 'android', 'app', 'src', 'main');
  if (!fs.existsSync(androidAppDir)) {
    throw new Error('Android platform not found. Run "npx cap add android" first.');
  }

  let manifestPatched = false;
  let activityPatched = false;
  let stylesPatched = false;

  const manifestPath = path.join(androidAppDir, 'AndroidManifest.xml');
  if (fs.existsSync(manifestPath)) {
    const original = fs.readFileSync(manifestPath, 'utf-8');
    const patched = patchAndroidManifestXml(original);
    if (patched !== original) {
      fs.writeFileSync(manifestPath, patched, 'utf-8');
      manifestPatched = true;
    }
  }

  const mainActivityPath = findMainActivityJava(path.join(androidAppDir, 'java'));
  if (mainActivityPath) {
    const original = fs.readFileSync(mainActivityPath, 'utf-8');
    const patched = patchMainActivityJava(original);
    if (patched !== original) {
      fs.writeFileSync(mainActivityPath, patched, 'utf-8');
      activityPatched = true;
    }
  }

  const stylesPath = path.join(androidAppDir, 'res', 'values', 'styles.xml');
  if (fs.existsSync(stylesPath)) {
    const original = fs.readFileSync(stylesPath, 'utf-8');
    const patched = patchStylesXml(original);
    if (patched !== original) {
      fs.writeFileSync(stylesPath, patched, 'utf-8');
      stylesPatched = true;
    }
  }

  return { manifestPatched, activityPatched, stylesPatched };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = configureAndroidProject(process.cwd());
  console.log('Configured Android project:', JSON.stringify(result));
}
