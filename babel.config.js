module.exports = function (api) {
  api.cache(true);

  return {
    // NativeWind 5-ийн className-ийг Metro (withNativewind) хариуцна.
    // 'nativewind/babel' нэмбэл web дээр импорт тойрч, хуудас 500 алдаа өгдөг.
    presets: ['babel-preset-expo'],

    plugins: [
      [
        'module-resolver',
        {
          root: ['./'],

          alias: {
            '@': './',
            'tailwind.config': './tailwind.config.js',
          },
        },
      ],
      'react-native-worklets/plugin',
    ],
  };
};
