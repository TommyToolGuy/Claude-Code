/**
 * Photography manifest.
 *
 * The brand calls for authentic dental photography. No licensed photos are in
 * the project yet, so every slot below shows a branded placeholder that says
 * what kind of photo belongs there. To add a real photo:
 *   1. Put the image file in /public/images/ (for example hero-patient.jpg).
 *   2. Set `src` below to "/images/hero-patient.jpg".
 * Only use photos you have a license for, and never photos of real patients
 * without their written permission.
 */
export type PhotoSlot = { src: string | null; alt: string; subject: string };

export const photos = {
  heroPatient: {
    src: null,
    alt: "A smiling patient talking with a friendly dental team member",
    subject: "Smiling adult patient in a bright, modern dental office",
  },
  howItWorksHero: {
    src: null,
    alt: "A person checking dentist options on their phone at home",
    subject: "Person on their phone at home, relaxed",
  },
  dentistPartner: {
    src: null,
    alt: "A dentist and assistant reviewing a new patient's information",
    subject: "Dentist and assistant at the front desk",
  },
  aboutTeam: {
    src: null,
    alt: "A patient care coordinator helping someone over the phone",
    subject: "Care coordinator on a headset, smiling",
  },
} satisfies Record<string, PhotoSlot>;
