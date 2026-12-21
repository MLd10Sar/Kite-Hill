import { StatusBar } from 'expo-status-bar';
import { WebView } from 'react-native-webview';
import html from './game';

// A fixed https baseUrl gives the page a stable origin, so localStorage saves survive restarts.
export default function App() {
  return (
    <>
      <StatusBar hidden />
      <WebView
        source={{ html, baseUrl: 'https://kitehill.app/' }}
        originWhitelist={['*']}
        style={{ flex: 1, backgroundColor: '#f0c894' }}
        domStorageEnabled
        mediaPlaybackRequiresUserAction={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
        textZoom={100}
      />
    </>
  );
}
