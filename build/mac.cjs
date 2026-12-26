// Both platforms use the same package.json, renderer, assets and version.
// Local/test builds use ad-hoc signing; public signed builds opt in explicitly.
const { build } = require('../package.json');
const signed = process.env.MAC_SIGNED_RELEASES === 'true';
if (signed) {
  const required = ['CSC_LINK', 'CSC_KEY_PASSWORD', 'APPLE_ID', 'APPLE_APP_SPECIFIC_PASSWORD', 'APPLE_TEAM_ID'];
  const missing = required.filter(key => !process.env[key]);
  if (missing.length) throw new Error('Missing macOS signing credentials: ' + missing.join(', '));
}
module.exports = {
  ...build,
  forceCodeSigning: signed,
  mac: {
    ...build.mac,
    // Manual-update releases need only the DMG. Squirrel.Mac needs ZIP + DMG
    // when a Developer ID signing identity is configured.
    target: signed ? ['dmg', 'zip'] : ['dmg'],
    ...(signed ? { notarize: true } : {
      identity: '-', notarize: false,
      entitlements: 'build/entitlements.adhoc.mac.plist',
      entitlementsInherit: 'build/entitlements.adhoc.mac.plist'
    })
  },
  extraMetadata: { macAutoUpdate: signed }
};
