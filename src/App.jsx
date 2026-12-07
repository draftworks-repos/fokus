import { useEffect, useRef } from 'react';
import { CartProvider } from './context/CartContext';
import { FlavorProvider } from './context/FlavorContext';
import Loader from './components/Loader/Loader';
import Navbar from './components/Navbar/Navbar';
import BottleStage from './components/BottleStage/BottleStage';
import DropCanvas from './components/DropCanvas/DropCanvas';
import SplashTrail from './components/SplashTrail/SplashTrail';
import Marquee from './components/Marquee/Marquee';
import Hero from './sections/Hero/Hero';
import FlavorNav from './sections/FlavorNav/FlavorNav';
import Inside from './sections/Inside/Inside';
import BuildPack from './sections/BuildPack/BuildPack';
import Community from './sections/Community/Community';
import Footer from './sections/Footer/Footer';
import CartDrawer from './components/CartDrawer/CartDrawer';
import OrderPopup from './components/OrderPopup/OrderPopup';
import { startTabFavicon } from './lib/faviconAnimator';

export default function App() {
  const grainRef = useRef(null);

  useEffect(startTabFavicon, []);

  useEffect(() => {
    const el = grainRef.current;
    if (!el) return;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(128, 128);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.random() > 0.5 ? 255 : 0;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = Math.floor(Math.random() * 255);
    }
    ctx.putImageData(img, 0, 0);
    el.style.backgroundImage = `url(${c.toDataURL('image/png')})`;
  }, []);

  return (
    <CartProvider>
      <FlavorProvider>
        <div className="app-shell">
          <Loader />
          <Navbar />
          <BottleStage />

          <main>
            <Hero />
            <Marquee />
            <FlavorNav />
            <Inside />
            <BuildPack />
            <Community />
            <div id="next-sections"></div>
          </main>

          <Footer />

          <CartDrawer />
          <OrderPopup />
          <SplashTrail />
          <DropCanvas />
          <div ref={grainRef} className="grain-overlay" aria-hidden="true" />
        </div>
      </FlavorProvider>
    </CartProvider>
  );
}
