import { CoffeeMachine, SeatedCrowd } from "./workplace";
import { CityAerial } from "./aerial";
import type { SetDef } from "../schema";
import { Floor, PlainWall, Wall } from "./room";
import { Plant, PictureFrame, Shelf, Window } from "./decor";
import { Cabinet, Clock, Desk, Door, OfficeChair, Whiteboard } from "./office";
import { Bench, Couch } from "./furniture";
import { Bush, Grass, Hills, Sky, StreetLamp, Tree } from "./outdoor";
import { Buildings, Hydrant, Shopfront, Sidewalk } from "./street";
import { Bed, Counter, FloorLamp, Fridge, Tv } from "./home";
import { Board, Curtain, Sand, Sea, Umbrella } from "./venue";
import type { PartComponent } from "./types";
import { DayBookshop, NightCafe, NightKitchen } from "./night";
import { CardVault, EvidenceWall, LedgerDesk, LostAndFound } from "./nightRooms";
import { StoryBush, StoryFence, StoryFlowers, StoryGround, StoryHills, StoryPond, StoryRock, StorySea, StorySky, StoryTree } from "./storyOutdoor";
import { StoryBed, StoryBench, StoryClubhouse, StoryDoor, StoryFloor, StoryHouse, StoryRug, StoryShelf, StorySofa, StoryTable, StoryWall, StoryWindow } from "./storyPlaces";
import { Galaxy, MoonFloor, NebulaSky, RingedPlanet } from "./cosmos";
import { ScienceWash } from "./scienceThemes";
import { CipherWash } from "./cipherWash";
import { CrewTrainBay, CrewTrainPole } from "./crewTrain";
import { CrewTrainNearSeats, CrewTrainSeat, CrewTrainStrap, CrewTrainTable } from "./crewTrainFurniture";
import { CrewMeetingRoom, CrewMeetingTable, CrewOfficeChair, CrewOfficeChairFront, CrewOfficeNear, CrewWhiteboard } from "./crewOffice";
import { CrewBackyard, CrewBbqGrill, CrewBbqNear, CrewCampChair, CrewEsky } from "./crewBbq";
import { Blueprint, DraftingTable, FumeHood, GridFloor, LabBench, Nebula, Planet, Starfield, VoidBackdrop, WallChart } from "./science";
import { ElevatorInterior, HorrorCorridor } from "./horror";

export const KITS = ["plain", "interior", "office", "park", "street", "beach", "abstract", "space", "lab", "story", "night", "crew"] as const;
export type Kit = (typeof KITS)[number];

export type PartInfo = {
  draw: PartComponent;
  /** Kits this part belongs to (SetLab groups by the first). */
  kits: readonly Kit[];
  /** Fills the frame (wall, floor, sky…) rather than standing in it. */
  backdrop?: boolean;
  /** Normally placed in the set's `foreground` list (draws over characters). */
  foreground?: boolean;
};

export const PART_INFO: Record<string, PartInfo> = {\n  "elevator-interior": { draw: ElevatorInterior, kits: ["interior"], backdrop: true },\n  "horror-corridor": { draw: HorrorCorridor, kits: ["interior"], backdrop: true },
  "plain-wall": { draw: PlainWall, kits: ["plain"], backdrop: true },
  wall: { draw: Wall, kits: ["interior", "office"], backdrop: true },
  floor: { draw: Floor, kits: ["interior", "office", "plain"], backdrop: true },
  window: { draw: Window, kits: ["interior", "office"] },
  shelf: { draw: Shelf, kits: ["interior", "office"] },
  frame: { draw: PictureFrame, kits: ["interior", "office"] },
  plant: { draw: Plant, kits: ["interior", "office"] },
  door: { draw: Door, kits: ["interior", "office"] },
  couch: { draw: Couch, kits: ["interior"] },
  clock: { draw: Clock, kits: ["office", "interior"] },
  whiteboard: { draw: Whiteboard, kits: ["office"] },
  cabinet: { draw: Cabinet, kits: ["office"] },
  chair: { draw: OfficeChair, kits: ["office"] },
  desk: { draw: Desk, kits: ["office"], foreground: true },
  sky: { draw: Sky, kits: ["park", "street"], backdrop: true },
  hills: { draw: Hills, kits: ["park"], backdrop: true },
  grass: { draw: Grass, kits: ["park"], backdrop: true },
  tree: { draw: Tree, kits: ["park", "street"] },
  bush: { draw: Bush, kits: ["park"] },
  bench: { draw: Bench, kits: ["park", "street"] },
  lamp: { draw: StreetLamp, kits: ["park", "street"] },
  buildings: { draw: Buildings, kits: ["street"], backdrop: true },
  sidewalk: { draw: Sidewalk, kits: ["street"], backdrop: true },
  shopfront: { draw: Shopfront, kits: ["street"] },
  "city-aerial": { draw: CityAerial, kits: ["street"], backdrop: true },
  "coffee-machine": { draw: CoffeeMachine, kits: ["office", "interior"] },
  "seated-crowd": { draw: SeatedCrowd, kits: ["office"] },
  hydrant: { draw: Hydrant, kits: ["street"] },
  curtain: { draw: Curtain, kits: ["plain"], backdrop: true },
  counter: { draw: Counter, kits: ["interior"] },
  fridge: { draw: Fridge, kits: ["interior"] },
  bed: { draw: Bed, kits: ["interior"] },
  tv: { draw: Tv, kits: ["interior"] },
  "floor-lamp": { draw: FloorLamp, kits: ["interior"] },
  board: { draw: Board, kits: ["office", "interior"] },
  sea: { draw: Sea, kits: ["beach"], backdrop: true },
  sand: { draw: Sand, kits: ["beach"], backdrop: true },
  umbrella: { draw: Umbrella, kits: ["beach"] },
  void: { draw: VoidBackdrop, kits: ["abstract", "space"], backdrop: true },
  "grid-floor": { draw: GridFloor, kits: ["abstract", "space"], backdrop: true },
  blueprint: { draw: Blueprint, kits: ["abstract"], backdrop: true },
  drafting: { draw: DraftingTable, kits: ["abstract"], backdrop: true },
  // Themed, animated cutaway grounds for the shorts (variant: dawn | tide | cosmos | lab).
  "science-wash": { draw: ScienceWash, kits: ["abstract"], backdrop: true },
  // Look 2.0 ground (series 007): ink-teal, light pools, edge digit rain, grain, vignette.
  "cipher-wash": { draw: CipherWash, kits: ["abstract"], backdrop: true },
  starfield: { draw: Starfield, kits: ["space"], backdrop: true },
  nebula: { draw: Nebula, kits: ["space"] },
  planet: { draw: Planet, kits: ["space"] },
  "nebula-sky": { draw: NebulaSky, kits: ["space"], backdrop: true },
  "moon-floor": { draw: MoonFloor, kits: ["space"], backdrop: true },
  galaxy: { draw: Galaxy, kits: ["space"] },
  "ringed-planet": { draw: RingedPlanet, kits: ["space"] },
  "lab-bench": { draw: LabBench, kits: ["lab"] },
  "fume-hood": { draw: FumeHood, kits: ["lab"] },
  "wall-chart": { draw: WallChart, kits: ["lab"] },
  // The night kit (The Catch): whole-frame rooms with a light cone and ambient motion.
  "night-kitchen": { draw: NightKitchen, kits: ["night"], backdrop: true },
  "night-cafe": { draw: NightCafe, kits: ["night"], backdrop: true },
  "day-bookshop": { draw: DayBookshop, kits: ["night"], backdrop: true },
  "card-vault": { draw: CardVault, kits: ["night"], backdrop: true },
  "ledger-desk": { draw: LedgerDesk, kits: ["night"], backdrop: true },
  "lost-found": { draw: LostAndFound, kits: ["night"], backdrop: true },
  "evidence-wall": { draw: EvidenceWall, kits: ["night"], backdrop: true },
  // The story kit: flat, outline-free parts for the shape tier.
  "story-sky": { draw: StorySky, kits: ["story"], backdrop: true },
  "story-hills": { draw: StoryHills, kits: ["story"], backdrop: true },
  "story-ground": { draw: StoryGround, kits: ["story"], backdrop: true },
  "story-sea": { draw: StorySea, kits: ["story"], backdrop: true },
  "story-wall": { draw: StoryWall, kits: ["story"], backdrop: true },
  "story-floor": { draw: StoryFloor, kits: ["story"], backdrop: true },
  "story-fence": { draw: StoryFence, kits: ["story"] },
  "story-tree": { draw: StoryTree, kits: ["story"] },
  "story-bush": { draw: StoryBush, kits: ["story"] },
  "story-flowers": { draw: StoryFlowers, kits: ["story"] },
  "story-pond": { draw: StoryPond, kits: ["story"] },
  "story-rock": { draw: StoryRock, kits: ["story"] },
  "story-house": { draw: StoryHouse, kits: ["story"] },
  "story-clubhouse": { draw: StoryClubhouse, kits: ["story"] },
  "story-bench": { draw: StoryBench, kits: ["story"] },
  "story-window": { draw: StoryWindow, kits: ["story"] },
  "story-door": { draw: StoryDoor, kits: ["story"] },
  "story-rug": { draw: StoryRug, kits: ["story"] },
  "story-bed": { draw: StoryBed, kits: ["story"] },
  "story-sofa": { draw: StorySofa, kits: ["story"] },
  "story-table": { draw: StoryTable, kits: ["story"] },
  "story-shelf": { draw: StoryShelf, kits: ["story"] },
  // The crew kit (the relatable three-person channel): bright whole-frame places with ambient motion.
  "crew-train-bay": { draw: CrewTrainBay, kits: ["crew"], backdrop: true },
  "crew-train-seat": { draw: CrewTrainSeat, kits: ["crew"] },
  "crew-train-pole": { draw: CrewTrainPole, kits: ["crew"] },
  "crew-train-table": { draw: CrewTrainTable, kits: ["crew"], foreground: true },
  "crew-train-strap": { draw: CrewTrainStrap, kits: ["crew"] },
  "crew-train-near-seats": { draw: CrewTrainNearSeats, kits: ["crew"], foreground: true },
  "crew-meeting-room": { draw: CrewMeetingRoom, kits: ["crew"], backdrop: true },
  "crew-office-chair": { draw: CrewOfficeChair, kits: ["crew"] },
  "crew-office-chair-front": { draw: CrewOfficeChairFront, kits: ["crew"] },
  "crew-meeting-table": { draw: CrewMeetingTable, kits: ["crew"], foreground: true },
  "crew-whiteboard": { draw: CrewWhiteboard, kits: ["crew"] },
  "crew-backyard": { draw: CrewBackyard, kits: ["crew"], backdrop: true },
  "crew-camp-chair": { draw: CrewCampChair, kits: ["crew"] },
  "crew-bbq-grill": { draw: CrewBbqGrill, kits: ["crew"], foreground: true },
  "crew-esky": { draw: CrewEsky, kits: ["crew"], foreground: true },
  "crew-office-near": { draw: CrewOfficeNear, kits: ["crew"], foreground: true },
  "crew-bbq-near": { draw: CrewBbqNear, kits: ["crew"], foreground: true },
};

export const PARTS: Record<string, PartComponent> = Object.fromEntries(Object.entries(PART_INFO).map(([id, p]) => [id, p.draw]));

/** The minimal backdrop each kit needs, used by labs and as a starting point for new sets. */
export const KIT_BACKDROP: Record<Kit, SetDef["layers"]> = {
  plain: [part("plain-wall"), part("floor")],
  interior: [part("wall"), part("floor")],
  office: [part("wall", { pattern: "stripes" }), part("floor")],
  park: [part("sky"), part("hills"), part("grass")],
  street: [part("sky"), part("buildings"), part("sidewalk")],
  beach: [part("sky"), part("sea"), part("sand")],
  abstract: [part("void"), part("grid-floor")],
  space: [part("starfield"), part("grid-floor")],
  lab: [part("wall", { pattern: "none" }), part("floor")],
  story: [part("story-sky"), part("story-hills"), part("story-ground")],
  night: [part("night-kitchen")],
  crew: [part("crew-train-bay")],
};

function part(id: string, extra: Partial<SetDef["layers"][number]> = {}): SetDef["layers"][number] {
  return { part: id, size: 1, flip: false, dx: 0, seatFor: [], ...extra };
}
