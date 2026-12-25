import { describe, it, expect } from 'vitest';
import { tallyVotes, replaceCaptain } from '../../src/core/voting';

const E = ['A', 'B', 'C', 'D', 'E', 'F'];

describe('tallyVotes', () => {
  it('ignores self votes, duplicates and ineligible', () => {
    const r = tallyVotes({ A: ['A', 'B', 'B', 'Z'], B: ['C'] }, 2, E);
    expect(r.counts.A ?? 0).toBe(0);
    expect(r.counts.B).toBe(1);
    expect(r.counts.Z).toBeUndefined();
  });
  it('truncates beyond n', () => {
    const r = tallyVotes({ A: ['B', 'C', 'D'] }, 2, E);
    expect(r.counts.D ?? 0).toBe(0);
  });
  it('clear winners', () => {
    const r = tallyVotes({ A: ['B', 'C'], D: ['B', 'C'], E: ['B', 'F'] }, 2, E);
    expect(r.elected.sort()).toEqual(['B', 'C']);
    expect(r.tie).toBeNull();
  });
  it('tie at the n-th place', () => {
    const r = tallyVotes({ A: ['B', 'C'], D: ['B', 'E'], F: ['B', 'A'] }, 2, E);
    expect(r.elected).toEqual(['B']);
    expect(r.tie).toEqual({ candidates: expect.arrayContaining(['C', 'E', 'A']), slots: 1 });
    expect(r.tie!.candidates.length).toBe(3);
  });
  it('absent (not eligible) cannot be elected', () => {
    const r = tallyVotes({ A: ['X', 'B'], C: ['X', 'B'], D: ['X', 'C'] }, 2, ['A', 'B', 'C', 'D']);
    expect(r.elected).not.toContain('X');
    expect(r.elected.sort()).toEqual(['B', 'C']);
  });
  it('fewer valid candidates than n', () => {
    const r = tallyVotes({ A: ['B'] }, 3, E);
    expect(r.elected).toEqual(['B']);
    expect(r.tie).toBeNull();
  });
  it('votes from ineligible voters are ignored', () => {
    const r = tallyVotes({ X: ['A'] }, 2, E);
    expect(r.elected).toEqual([]);
  });
});

describe('replaceCaptain', () => {
  it('replaces in place', () => {
    expect(replaceCaptain(['A', 'B', 'C'], 'B', 'D')).toEqual(['A', 'D', 'C']);
  });
});
