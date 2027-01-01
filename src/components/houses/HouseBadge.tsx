import { Circle, Diamond, Flame, Heart, Leaf, type LucideIcon, Moon, Shield, Square, Star, Sun, Triangle, Zap } from "lucide-react";
import type { House, HouseSign } from "@/lib/houses";

const SHAPES: Record<HouseSign, LucideIcon> = {
  STAR: Star, MOON: Moon, SUN: Sun, LEAF: Leaf, FLAME: Flame, SHIELD: Shield, DIAMOND: Diamond, TRIANGLE: Triangle, CIRCLE: Circle,
  SQUARE: Square, HEART: Heart, BOLT: Zap,
};

/** A house's name on its colour, beside its shape. The page using it loads theme/houses.css. */
export function HouseBadge({ house }: { house: Pick<House, "name" | "color" | "sign"> }) {
  const Shape = SHAPES[house.sign];
  return <span className="house-badge" data-color={house.color}><Shape aria-hidden="true" /><bdi>{house.name}</bdi></span>;
}
