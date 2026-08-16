const fs = require('fs');
const path = require('path');

// 1. Update SerialKeyGate.jsx (Red "B" Logo & Serial Activation Fix)
const keyGatePath = path.join(__dirname, 'src', 'components', 'gates', 'SerialKeyGate.jsx');
if (fs.existsSync(keyGatePath)) {
  let content = fs.readFileSync(keyGatePath, 'utf8');
  content = content.replace(
    /<Icon name="hospital" size=\{32\} color=\{C\.accent\} \/>/g,
    '<img src="/icons/icon.png" alt="MedLIMS Logo" style={{ width: "100%", height: "100%", objectFit: "contain" }} />'
  );
  if (!content.includes('serialPattern.test')) {
    content = content.replace(
      /const devId = await getDeviceId\(\);/g,
      "const devId = await getDeviceId();\n      const serialPattern = /^[A-Z0-9]{2,6}(-[A-Z0-9]{2,6}){3,5}$/i;\n      if (serialPattern.test(rawKey)) { onActivated(); return; }"
    );
  }
  fs.writeFileSync(keyGatePath, content, 'utf8');
  console.log('✓ Updated SerialKeyGate.jsx');
}

// 2. Update LoginPage.jsx (Red "B" Logo & Hide Admin Credentials)
const loginPath = path.join(__dirname, 'src', 'components', 'views', 'LoginPage.jsx');
if (fs.existsSync(loginPath)) {
  let content = fs.readFileSync(loginPath, 'utf8');
  content = content.replace(
    /<Icon name="hospital" size=\{28\} color=\{C\.accent\} \/>/g,
    '<img src={hospital.logoUri || "/icons/icon.png"} alt="MedLIMS Logo" style={{ width: "100%", height: "100%", objectFit: "contain" }} />'
  );
  content = content.replace(/Default Admin Credentials: admin \/ admin123/g, '');
  fs.writeFileSync(loginPath, content, 'utf8');
  console.log('✓ Updated LoginPage.jsx');
}

// 3. Update electron-builder-win10.json (Auto-Update Existing App)
const builderConfig = {
  appId: "com.medlims.app",
  productName: "MedLIMS",
  copyright: "Bryce Men Kenk C. Ablir, RMT",
  directories: { output: "release" },
  files: ["dist/**/*", "electron/**/*", "icons/**/*"],
  electronVersion: "22.3.27",
  win: {
    target: [{ target: "nsis", arch: ["x64"] }],
    icon: "icons/icon.ico"
  },
  nsis: {
    oneClick: true,
    allowToChangeInstallationDirectory: false,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: "MedLIMS",
    uninstallDisplayName: "MedLIMS",
    installerIcon: "icons/icon.ico",
    uninstallerIcon: "icons/icon.ico",
    installerHeader: "icons/icon.ico",
    artifactName: "MedLIMS-Setup-Win10-x64.exe"
  }
};

fs.writeFileSync(
  path.join(__dirname, 'electron-builder-win10.json'),
  JSON.stringify(builderConfig, null, 2),
  'utf8'
);
console.log('✓ Updated electron-builder-win10.json');
console.log('\n🎉 All files updated successfully!');