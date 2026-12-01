// Care & choice module: what living with a species asks of a person.
// Content is general husbandry guidance from welfare organisations, written
// for Kyiv owners. Never a diagnosis, never a dose: health sections only say
// when to call a vet, and every guide links back to the urgent flow.

import type { AnimalType } from "@/lib/types";

export type SpeciesId =
  | "dog" | "cat" | "rabbit" | "guinea-pig" | "hamster" | "rat"
  | "budgie" | "red-eared-slider" | "bearded-dragon" | "ferret";

/** 1 = low, 2 = moderate, 3 = high. */
export type Level = 1 | 2 | 3;

export interface SpeciesTraits {
  /** Typical lifespan in years (range), as welfare sources state it. */
  lifespan: [number, number];
  /** Room the animal needs to live well (cage/enclosure or home). */
  space: Level;
  /** Daily hands-on time: feeding, cleaning, play, walks. */
  dailyTime: Level;
  /** Hours it can be left alone in a day without suffering (healthy adult). */
  aloneHours: number;
  /** Running costs: food, bedding, lighting, vet care for exotics. */
  cost: Level;
  /** Noise for neighbours. */
  noise: Level;
  /** Sheds fur or dander that commonly bothers allergic people. */
  furAllergen: boolean;
  /** Suits a first-time owner who is willing to learn. */
  beginner: boolean;
  /** Safe with young children under adult supervision. */
  youngKids: boolean;
  /** How it enjoys contact: held, near you, or mostly watched. */
  contact: "cuddly" | "companion" | "watch";
  /** Needs its own kind for company. */
  needsCompany: boolean;
  /** Mostly active at night or dusk. */
  nocturnal: boolean;
  /** Needs a vet who treats exotic animals. */
  exoticVet: boolean;
}

export interface CareSection {
  title: string;
  points: string[];
}

export interface Species {
  id: SpeciesId;
  name: string;
  /** Short form for chips: «Кролик». */
  short: string;
  /** Catalogue animal type used for search links and medical cards. */
  animalType: AnimalType;
  group: "Класичні" | "Дрібні ссавці" | "Птахи" | "Рептилії";
  lead: string;
  traits: SpeciesTraits;
  /** Honest "is this for you" lines, written to the reader. */
  fit: string[];
  housing: CareSection;
  feeding: CareSection & { avoid: string[] };
  routine: CareSection;
  /** Signs that mean "call a vet today". Not a diagnosis. */
  vetNow: string[];
  facts: string[];
  /** Where the guidance comes from. */
  sources: { label: string; url: string }[];
}
