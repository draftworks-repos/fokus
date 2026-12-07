import { useEffect, useState } from 'react';
import { gsap } from '../../lib/gsap';
import { useFlavor } from '../../context/FlavorContext';
import { useCart } from '../../context/CartContext';
import BubbleTag from '../BubbleTag/BubbleTag';
import './Navbar.css';

export default function Navbar() {
  const { loaderDone, isMobile, reducedMotion } = useFlavor();
  const { cartCount, isDrawerOpen, openDrawer, registerCartTagRef } = useCart();
  const [onDarkSeam, setOnDarkSeam] = useState(false);

  useEffect(() => {
    const checkSeam = () => {
      const hero = document.getElementById('hero');
      if (!hero) return;
      const heroBottom = hero.getBoundingClientRect().bottom;
      setOnDarkSeam(heroBottom > 18 && heroBottom < 105);
    };

    checkSeam();
    window.addEventListener('scroll', checkSeam, { passive: true });
    window.addEventListener('resize', checkSeam);
    return () => {
      window.removeEventListener('scroll', checkSeam);
      window.removeEventListener('resize', checkSeam);
    };
  }, []);

  const scrollToTarget = (e, selector) => {
    e.preventDefault();
    const el = document.querySelector(selector);
    if (!el) return;

    const flavorRoot = el.closest('.pin-spacer') || el;
    const targetY =
      selector === '#flavors' ? flavorRoot.offsetTop + (isMobile ? 60 : 120) : el;

    if (reducedMotion) {
      if (typeof targetY === 'number') window.scrollTo(0, targetY);
      else el.scrollIntoView();
    } else {
      gsap.to(window, {
        duration: 0.95,
        scrollTo: { y: targetY, autoKill: true },
        ease: 'power3.inOut',
      });
    }
  };

  return (
    <header
      className={`fokus-nav ${onDarkSeam ? 'is-on-dark-seam' : ''}`}
      aria-label="Main navigation"
    >
      <div className="container fokus-nav__inner">
        <a
          id="navbar-logo-target"
          href="#hero"
          className={`fokus-nav__logo ${loaderDone ? '' : 'is-hidden-for-loader'}`}
          onClick={(e) => scrollToTarget(e, '#hero')}
        >
          FOKUS
        </a>

        <div className="fokus-nav__right">
          <nav className="fokus-nav__links" aria-label="Primary sections">
            <a
              href="#flavors"
              className="fokus-nav__link"
              onClick={(e) => scrollToTarget(e, '#flavors')}
            >
              Flavors
            </a>
            <a
              href="#next-sections"
              className="fokus-nav__link fokus-nav__link--secondary"
              onClick={(e) => scrollToTarget(e, '#next-sections')}
            >
              Our story
            </a>
            <a
              href="#next-sections"
              className="fokus-nav__link fokus-nav__link--secondary"
              onClick={(e) => scrollToTarget(e, '#next-sections')}
            >
              Shop
            </a>
          </nav>

          <BubbleTag
            ref={registerCartTagRef}
            as="button"
            type="button"
            variant={onDarkSeam ? 'cream' : 'ink'}
            className="fokus-nav__cart"
            aria-label={`Cart (${cartCount} items)`}
            aria-expanded={isDrawerOpen}
            aria-controls="cart-drawer"
            onClick={openDrawer}
          >
            <span>Cart</span>
            <span className="fokus-nav__cart-count">{cartCount}</span>
          </BubbleTag>
        </div>
      </div>
    </header>
  );
}
