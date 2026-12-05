import React, { useState, useEffect } from 'react';
import { Compass, MapPin, Navigation } from 'lucide-react';
import { getDeviceCoordinates } from '../mobile';

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

const CITY_COORDS = {
  Casablanca: { lat: 33.5731, lng: -7.5898 },
  Rabat: { lat: 34.0209, lng: -6.8416 },
  Marrakesh: { lat: 31.6295, lng: -7.9811 },
  Fes: { lat: 34.0181, lng: -5.0078 },
  Tangier: { lat: 35.7595, lng: -5.834 },
  Agadir: { lat: 30.4278, lng: -9.5981 },
  Oujda: { lat: 34.6814, lng: -1.9086 },
  Meknes: { lat: 33.8935, lng: -5.5473 },
  Tetouan: { lat: 35.5889, lng: -5.3626 },
};

function calculateQiblaBearing(lat, lng) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;
  const phi1 = toRad(lat);
  const phi2 = toRad(KAABA_LAT);
  const dLambda = toRad(KAABA_LNG - lng);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export default function QiblaView({ city, notify }) {
  const defaultCoords = CITY_COORDS[city] || CITY_COORDS.Casablanca;
  const [coords, setCoords] = useState(defaultCoords);
  const [heading, setHeading] = useState(null);
  const [locating, setLocating] = useState(false);

  const qiblaAngle = Math.round(calculateQiblaBearing(coords.lat, coords.lng));
  const needleRotation = heading !== null ? qiblaAngle - heading : qiblaAngle;
  const isAligned = heading !== null && Math.abs(((needleRotation + 540) % 360) - 180) < 6;

  useEffect(() => {
    const handleOrientation = (event) => {
      let compassHeading = null;
      if (typeof event.webkitCompassHeading === 'number') {
        compassHeading = event.webkitCompassHeading;
      } else if (typeof event.alpha === 'number') {
        compassHeading = (360 - event.alpha) % 360;
      }
      if (compassHeading !== null && !Number.isNaN(compassHeading)) {
        setHeading(Math.round(compassHeading));
      }
    };

    window.addEventListener('deviceorientationabsolute', handleOrientation, true);
    window.addEventListener('deviceorientation', handleOrientation, true);
    return () => {
      window.removeEventListener('deviceorientationabsolute', handleOrientation, true);
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, []);

  const detectQiblaGps = async () => {
    setLocating(true);
    try {
      const pos = await getDeviceCoordinates();
      setCoords({ lat: pos.latitude, lng: pos.longitude });
      notify?.('تم تحديث اتجاه القبلة حسب موقعك بدقة', 'success');
    } catch {
      notify?.('تعذر الوصول لموقع GPS، يتم الحساب حسب المدينة الحالية', 'info');
    } finally {
      setLocating(false);
    }
  };

  return (
    <div className="section-page">
      <div className="card section-hero-mini">
        <div className="section-title-row">
          <Compass size={26} color="var(--primary)" />
          <h2>اتجاه القبلة</h2>
        </div>
        <p>تحديد دقيق لزاوية القبلة نحو الكعبة المشرفة</p>
      </div>

      <div className="card qibla-compass-card">
        <div className={`qibla-status-pill ${isAligned ? 'aligned' : ''}`}>
          {isAligned
            ? 'أنت الآن متجه نحو القبلة تماماً'
            : heading !== null
            ? 'حرّك الهاتف حتى يتجه السهم للأعلى نحو الكعبة'
            : `زاوية القبلة من الشمال: ${qiblaAngle}°`}
        </div>

        <div className={`qibla-dial ${isAligned ? 'aligned' : ''}`}>
          <span className="qibla-dir n">N</span>
          <span className="qibla-dir e">E</span>
          <span className="qibla-dir s">S</span>
          <span className="qibla-dir w">W</span>
          <div
            className="qibla-needle-wrap"
            style={{ transform: `rotate(${needleRotation}deg)` }}
          >
            <Navigation size={44} className="qibla-needle-icon" />
            <div className="qibla-kaaba-dot">🕋</div>
          </div>
        </div>

        <div className="qibla-metrics">
          <div>
            <span>زاوية القبلة</span>
            <strong>{qiblaAngle}°</strong>
          </div>
          <div>
            <span>اتجاه الهاتف</span>
            <strong>{heading !== null ? `${heading}°` : 'ثابت'}</strong>
          </div>
          <div>
            <span>الموقع</span>
            <strong>{city}</strong>
          </div>
        </div>

        <button
          type="button"
          className="login-btn w-full"
          style={{ justifyContent: 'center' }}
          onClick={detectQiblaGps}
          disabled={locating}
        >
          <MapPin size={18} />
          <span>{locating ? 'جاري تحديد الموقع...' : 'تحديث القبلة عبر GPS'}</span>
        </button>
      </div>
    </div>
  );
}
