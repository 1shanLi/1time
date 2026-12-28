// 打包：Mac（Apple 芯片）和 Windows（64 位）。
const { packager } = require('@electron/packager');
const fs = require('fs'), path = require('path');
const { version } = require('./package.json');
(async () => {
  const out = await packager({
    dir: __dirname, out: 'dist', overwrite: true, name: 'Zaizuo', appBundleId: 'com.zaizuo.app', appVersion: version, asar: true, prune: true,
    ignore: [/^\/(dist|build|test)($|\/)/, /^\/(build\.js|README\.md|LICENSE|\.gitignore)$/],
    platform: ['darwin', 'win32'], arch: process.env.ARCH || undefined,
    osxUniversal: undefined, icon: path.join(__dirname, 'build/icon'),
    extendInfo: { LSUIElement: true, CFBundleDisplayName: '在做', CFBundleDevelopmentRegion: 'zh_CN' },
    win32metadata: { ProductName: '在做', FileDescription: '在做', CompanyName: '在做' },
    ...(process.env.TARGET ? { platform: process.env.TARGET.split('-')[0], arch: process.env.TARGET.split('-')[1] } : { arch: ['arm64', 'x64'] }),
  });
  // 去掉用不到的语言包
  const keep = /^(zh[-_]CN|en[-_]US|en|zh_CN)\b/;
  for (const d of out) {
    for (const p of [path.join(d, 'locales'), path.join(d, 'Zaizuo.app/Contents/Resources'), path.join(d, 'Zaizuo.app/Contents/Frameworks/Electron Framework.framework/Versions/A/Resources')]) {
      if (fs.existsSync(p)) for (const f of fs.readdirSync(p)) if (/\.(pak|lproj)$/.test(f) && !/^(resources|chrome_)/.test(f) && !keep.test(f)) fs.rmSync(path.join(p, f), { recursive: true });
    }
    console.log(d);
  }
})().catch((e) => { console.error(e); process.exit(1); });
