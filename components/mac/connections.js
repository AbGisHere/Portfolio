'use client';

import { useState } from 'react';
import { joinFirefly, pairMug, useCtf } from './ctfStore';
import { setSystem, useSystem } from './systemStore';

/**
 * The networks in range and the things on the desk to pair with, for Control
 * Centre's menus and Settings' panes alike: the scene's own (no Apple names;
 * EasterEggs.md). Two of them ask for something first, the CTF's
 * (ctfStore.js): Firefly Guest's password and the Tea Mug's PIN (0.6.46).
 */
const KNOWN = ['Meadow'];
const NETWORKS = ['Pool House', 'Firefly Guest', 'Birdsong 5G', 'FBI Surveillance Van'];
const DEVICES = ['Desk Lamp', 'Tea Mug', 'Reading Glasses', "The Developer's Headphones"];
const FIREFLY = 'Firefly Guest';
const MUG = 'Tea Mug';
// Always busy.
const HEADPHONES = "The Developer's Headphones";

export function useConnections() {
  const network = useSystem('network');
  const paired = useSystem('paired');
  const ctf = useCtf();
  // The row asking for a password or a PIN, and what it has said back.
  const [ask, setAsk] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (kind, value) => {
    setAsk(a => ({ ...a, busy: true, error: null }));
    const text = kind === 'wifi' ? await joinFirefly(value) : await pairMug(value);
    if (!text) {
      const error = kind === 'wifi' ? 'Incorrect password.' : !ctf.keys[1] ? 'The Tea Mug doesn’t trust you yet.' : 'Pairing failed. Wrong PIN?';
      return setAsk(a => ({ ...a, busy: false, error }));
    }
    if (kind === 'wifi') setSystem({ network: FIREFLY });
    else setSystem({ paired: [...new Set([...paired, MUG])] });
    return setAsk(a => ({ ...a, busy: false, text }));
  };
  const toggleAsk = kind => setAsk(a => (a?.kind === kind && !a.text ? null : { kind }));

  return {
    networks: [
      { name: 'Known Network', items: KNOWN.map(n => ({ id: n, label: n, on: network === n })) },
      {
        name: 'Other Networks',
        items: NETWORKS.map(n => ({
          id: n,
          label: n,
          on: network === n,
          note: n === FIREFLY && !ctf.notes.firefly && network !== n ? 'Password' : null,
        })),
      },
    ],
    devices: [
      {
        name: 'Devices',
        items: DEVICES.map(d => ({
          id: d,
          label: d,
          on: paired.includes(d),
          note: d === HEADPHONES && busy ? 'In use. Always.' : paired.includes(d) ? 'Connected' : null,
        })),
      },
    ],
    networkAsk: ask?.kind === 'wifi' ? { ...ask, id: FIREFLY, placeholder: 'Password', onSubmit: v => submit('wifi', v) } : null,
    deviceAsk: ask?.kind === 'bt' ? { ...ask, id: MUG, pin: true, placeholder: 'PIN', onSubmit: v => submit('bt', v) } : null,
    closeAsk: () => setAsk(null),
    pickNetwork: n => {
      if (n === FIREFLY && !ctf.notes.firefly) return toggleAsk('wifi');
      setAsk(null);
      return setSystem({ network: n });
    },
    pickDevice: d => {
      if (d === HEADPHONES) return setBusy(true);
      if (d === MUG && !ctf.notes.mug && !paired.includes(MUG)) return toggleAsk('bt');
      return setSystem({ paired: paired.includes(d) ? paired.filter(p => p !== d) : [...paired, d] });
    },
  };
}
