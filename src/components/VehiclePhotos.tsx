// Realistic vehicle photos (Pixabay Content License, royalty-free).
// Chosen frames show no visible brand logo and no license plate.
// Motor: https://pixabay.com/photos/street-motorbike-scooter-wall-6950344/
// Mobil: https://pixabay.com/photos/people-car-tesla-model-s-2591874/
export const VEHICLE_PHOTOS = {
  motor: 'https://cdn.pixabay.com/photo/2022/02/06/18/33/street-6950344_1280.jpg',
  mobil: 'https://cdn.pixabay.com/photo/2017/08/06/12/06/people-2591874_1280.jpg',
} as const;

export function VehiclePhoto({
  type,
  className = 'h-28 sm:h-32',
}: {
  type: 'motor' | 'mobil';
  className?: string;
}) {
  const isMotor = type === 'motor';
  return (
    <span className={`relative block w-full overflow-hidden rounded-2xl bg-slate-100 ${className}`}>
      <img
        src={VEHICLE_PHOTOS[type]}
        alt={isMotor ? 'Foto motor matik asli' : 'Foto mobil asli'}
        loading="lazy"
        draggable={false}
        className={
          isMotor
            ? 'h-full w-full origin-[82%_72%] scale-[2.25] object-cover object-[82%_72%]'
            : 'h-full w-full object-cover object-center'
        }
      />
    </span>
  );
}
