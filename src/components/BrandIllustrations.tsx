import React from 'react';
import dealImg from '../assets/images/kamoj_deal_red_1798608572905.jpg';
import safetyImg from '../assets/images/kamoj_safety_red_1798608574274.jpg';
import passkeyImg from '../assets/images/kamoj_passkey_red_1798608574829.jpg';
import locationImg from '../assets/images/kamoj_location_red_1798608574424.jpg';
import courierImg from '../assets/images/kamoj_courier_red_1798608576078.jpg';
import safetyShieldImg from '../assets/images/onboarding_safety_shield_1798652036955.jpg';

// Studio-quality KamOjek black-white-crimson editorial illustrations
// matching the KamOj logo palette and #141414 dark canvas

const KAMOJ_ILLUSTRATIONS = {
  deal: dealImg,
  safety: safetyImg,
  passkey: passkeyImg,
  location: locationImg,
  courier: courierImg,
};

export function DealIllustration() {
  return (
    <img
      src={KAMOJ_ILLUSTRATIONS.deal}
      alt="Transaksi adil dan kesepakatan harga langsung antara penumpang dan driver KamOjek"
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover rounded-[2rem] shadow-2xl ring-1 ring-black/10 select-none pointer-events-none"
    />
  );
}

export function ServicesSlide2Illustration() {
  return (
    <img
      src={safetyShieldImg}
      alt="Keselamatanmu Prioritas KamOjek"
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover rounded-[2rem] shadow-2xl ring-1 ring-black/10 select-none pointer-events-none"
    />
  );
}

export function SafetyIllustration() {
  return (
    <img
      src={KAMOJ_ILLUSTRATIONS.safety}
      alt="Pengemudi KamOjek terverifikasi demi keselamatan perjalanan Anda"
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover rounded-[2rem] shadow-2xl ring-1 ring-black/10 select-none pointer-events-none"
    />
  );
}

export function PasskeyIllustration() {
  return (
    <img
      src={KAMOJ_ILLUSTRATIONS.passkey}
      alt="Login cepat dan aman menggunakan kunci sandi biometrik"
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover rounded-[2rem] shadow-2xl ring-1 ring-black/10 select-none pointer-events-none"
    />
  );
}

export function LocationIllustration() {
  return (
    <img
      src={KAMOJ_ILLUSTRATIONS.location}
      alt="Izinkan akses lokasi untuk menemukan pengemudi KamOjek terdekat di seluruh Indonesia"
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover rounded-[2rem] shadow-2xl ring-1 ring-black/10 select-none pointer-events-none"
    />
  );
}

export function CourierGiftGraphic() {
  return (
    <img
      src={KAMOJ_ILLUSTRATIONS.courier}
      alt="Kirim hadiah dan jastip cepat bersama kurir KamOjek"
      referrerPolicy="no-referrer"
      className="w-20 h-14 object-cover rounded-xl shrink-0 mix-blend-lighten select-none pointer-events-none"
    />
  );
}
