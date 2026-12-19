# Preserve module entry points registered in BlockingPackage. React Native,
# Expo, WebView and Android components also contribute their consumer rules.
-keep class com.browshelf.app.blocking.BlockingPackage { *; }
-keep class com.browshelf.app.blocking.FilterModule { *; }
-keep class com.browshelf.app.catalogs.CatalogModule { *; }
-keep class com.browshelf.app.reminders.ClockModule { *; }
