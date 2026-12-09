import type { WorkoutTemplate } from '../types';

export const BUILT_IN_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'push-day', name: 'Push day', category: 'strength', durationMin: 55, rpe: 7, region: 'upper', builtIn: true,
    exercises: [
      { exerciseId: 'bench-press', sets: 4, reps: 8, loadKg: 60 },
      { exerciseId: 'overhead-press', sets: 3, reps: 8, loadKg: 40 },
      { exerciseId: 'incline-press', sets: 3, reps: 10, loadKg: 30 },
      { exerciseId: 'tricep-extension', sets: 3, reps: 12, loadKg: 20 },
    ],
  },
  {
    id: 'pull-day', name: 'Pull day', category: 'strength', durationMin: 55, rpe: 7, region: 'upper', builtIn: true,
    exercises: [
      { exerciseId: 'row', sets: 4, reps: 8, loadKg: 50 },
      { exerciseId: 'lat-pulldown', sets: 3, reps: 10, loadKg: 45 },
      { exerciseId: 'face-pull', sets: 3, reps: 15, loadKg: 20 },
      { exerciseId: 'bicep-curl', sets: 3, reps: 12, loadKg: 15 },
    ],
  },
  {
    id: 'leg-day', name: 'Leg day', category: 'strength', durationMin: 60, rpe: 7, region: 'lower', builtIn: true,
    exercises: [
      { exerciseId: 'squat', sets: 4, reps: 6, loadKg: 80 },
      { exerciseId: 'romanian-deadlift', sets: 3, reps: 8, loadKg: 70 },
      { exerciseId: 'leg-press', sets: 3, reps: 12, loadKg: 120 },
      { exerciseId: 'calf-raise', sets: 3, reps: 15, loadKg: 40 },
    ],
  },
  {
    id: 'full-body', name: 'Full body', category: 'strength', durationMin: 60, rpe: 6, region: 'full', builtIn: true,
    exercises: [
      { exerciseId: 'squat', sets: 3, reps: 8, loadKg: 60 },
      { exerciseId: 'bench-press', sets: 3, reps: 8, loadKg: 50 },
      { exerciseId: 'row', sets: 3, reps: 8, loadKg: 45 },
      { exerciseId: 'overhead-press', sets: 2, reps: 10, loadKg: 30 },
    ],
  },
  { id: 'run-5k', name: '5 km run', category: 'run', durationMin: 30, rpe: 6, distanceKm: 5, builtIn: true },
  { id: 'easy-walk', name: 'Easy walk', category: 'walk', durationMin: 40, rpe: 3, distanceKm: 3.5, builtIn: true },
  { id: 'cycle-commute', name: 'Cycle commute', category: 'cycle', durationMin: 30, rpe: 5, distanceKm: 10, builtIn: true },
  { id: 'swim-laps', name: 'Swim laps', category: 'swim', durationMin: 35, rpe: 6, distanceKm: 1.2, builtIn: true },
  {
    id: 'calisthenics', name: 'Calisthenics', category: 'bodyweight', durationMin: 40, rpe: 6, builtIn: true,
    exercises: [
      { exerciseId: 'push-up', sets: 4, reps: 15 },
      { exerciseId: 'pull-up', sets: 4, reps: 6 },
      { exerciseId: 'dip', sets: 3, reps: 10 },
      { exerciseId: 'plank', sets: 3, reps: 1 },
    ],
  },
  { id: 'yoga-flow', name: 'Yoga flow', category: 'mobility', durationMin: 45, rpe: 3, builtIn: true },
  { id: 'tennis-match', name: 'Tennis match', category: 'racket', durationMin: 60, rpe: 6, builtIn: true },
  { id: 'five-a-side', name: 'Five-a-side football', category: 'sport', durationMin: 60, rpe: 7, builtIn: true },
];
