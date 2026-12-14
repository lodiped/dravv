import dravv from './dravv.json';
import astral from './astral.json';
import fistel from './fistel.json';
import rovaro from './rovaro.json';
import naciopetro from './naciopetro.json';
import type { BrandData } from './types';

// Add new brands here as you create their /<slug> route and JSON file.
export const brands: BrandData[] = [dravv, astral, fistel, rovaro, naciopetro];
