const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

// Windows stops at 260 characters. CMake only shortens object paths by default when it targets Windows itself.
const SHORT_PATHS = 'externalNativeBuild { cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=240" } }';

/** Keeps Gradle inside the memory of a 16 GB laptop and keeps native build paths short enough for Windows. */
module.exports = (config) => {
  config = withAppBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes(SHORT_PATHS)) {
      const next = c.modResults.contents.replace(/defaultConfig\s*\{/, (m) => `${m}\n        ${SHORT_PATHS}`);
      if (next === c.modResults.contents) throw new Error('defaultConfig not found in android/app/build.gradle');
      c.modResults.contents = next;
    }
    return c;
  });
  return withGradleProperties(config, (c) => {
    const set = (key, value) => {
      c.modResults = c.modResults.filter((p) => !(p.type === 'property' && p.key === key));
      c.modResults.push({ type: 'property', key, value });
    };
    set('org.gradle.jvmargs', '-Xmx2560m -XX:MaxMetaspaceSize=768m');
    set('org.gradle.workers.max', '3');
    set('org.gradle.daemon', 'false');
    return c;
  });
};
