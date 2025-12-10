import { atom } from 'jotai';

export const letterContentAtom = atom<string>('');

export const clearLetterAtom = atom(
  null,
  (_get, set) => {
    set(letterContentAtom, '');
  }
);