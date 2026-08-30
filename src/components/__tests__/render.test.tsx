/**
 * The render smoke test.
 *
 * Mounts the real app — real providers, real navigator, real screens — over an in-memory
 * implementation of the repository interface, and walks it. A green logic suite has previously
 * hidden a layout bug in a project built this way, so this test exists to catch the class of
 * failure where every unit passes and the app still renders nothing.
 *
 * Storage itself is proven separately, against real SQLite, in `data/__tests__`.
 *
 * It uses `TestApp` from `App.tsx` rather than rebuilding the provider tree, so a provider added
 * to the app and forgotten here fails immediately instead of drifting.
 */

import React from 'react';
import { Text } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { Button, Pressed } from '../Buttons';
import { RepositoryProvider } from '../../data/RepositoryProvider';
import { SettingsProvider } from '../../app/SettingsProvider';

import { TestApp } from '../../../App';
import {
  createMemoryRepositories,
  type MemoryRepositories,
} from '../../data/__tests__/memoryRepositories';
import { createInitialState } from '../../domain/state';
import { DEFAULT_APPEARANCE } from '../../content/appearance';

jest.useFakeTimers();

let repositories: MemoryRepositories;

beforeEach(() => {
  repositories = createMemoryRepositories();
});

/** Lets the providers' async load settle before assertions. */
async function settle() {
  await act(async () => {
    jest.advanceTimersByTime(50);
  });
}

async function seedSave() {
  await repositories.saves.save({
    character: { name: 'Wren', appearance: DEFAULT_APPEARANCE },
    state: {
      ...createInitialState(),
      met: ['ellis', 'margo'],
      diary: ['d_waking', 'd_ticket', 'd_ellis'],
      trust: { ellis: 4, margo: 2, ruth: 0 },
      warmth: { ellis: 2, margo: 3, ruth: 0 },
      chaptersDone: ['ch1'],
    },
    position: { chapter: 'ch2', node: 'c2_open' },
    updatedAt: Date.now(),
  });
}

describe('cold start', () => {
  it('renders the main menu with no save', async () => {
    render(<TestApp repositories={repositories} />);
    await settle();

    expect(await screen.findByText('The City\nRemembers')).toBeTruthy();
    expect(screen.getByTestId('menu-new')).toBeTruthy();
    // Nothing to continue, so no Continue card and no Chapters entry.
    expect(screen.queryByTestId('menu-continue')).toBeNull();
    expect(screen.queryByTestId('menu-chapters')).toBeNull();
  });

  it('shows the slogan', async () => {
    render(<TestApp repositories={repositories} />);
    await settle();
    expect(screen.getByText(/Some cities don't want to be found/)).toBeTruthy();
  });
});

describe('with a save', () => {
  it('offers Continue pointing at the stored chapter', async () => {
    await seedSave();
    render(<TestApp repositories={repositories} />);
    await settle();

    const button = await screen.findByTestId('menu-continue');
    expect(button).toBeTruthy();
    expect(screen.getByText(/Chapter 2 — The Stranger/)).toBeTruthy();
  });
});

describe('navigation', () => {
  it('opens the character creator and renders every option row', async () => {
    render(<TestApp repositories={repositories} />);
    await settle();

    fireEvent.press(screen.getByTestId('menu-new'));
    await settle();

    expect(await screen.findByTestId('name-input')).toBeTruthy();
    // Section labels render through `Type caps`, which uppercases them.
    expect(screen.getByText('SKIN TONE')).toBeTruthy();
    expect(screen.getByText('HAIRSTYLE')).toBeTruthy();
    expect(screen.getByText('HAIR COLOUR')).toBeTruthy();
    expect(screen.getByText('EYE COLOUR')).toBeTruthy();
    expect(screen.getByText('OUTFIT')).toBeTruthy();
    expect(screen.getByText('ACCESSORY')).toBeTruthy();
    expect(screen.getByTestId('creator-confirm')).toBeTruthy();
  });

  it('opens the diary and shows its empty state before anything is found', async () => {
    render(<TestApp repositories={repositories} />);
    await settle();

    fireEvent.press(screen.getByTestId('menu-diary'));
    await settle();

    expect(await screen.findByText('Nothing written down yet')).toBeTruthy();
  });

  it('opens the characters screen and shows its empty state before anyone is met', async () => {
    render(<TestApp repositories={repositories} />);
    await settle();

    fireEvent.press(screen.getByTestId('menu-characters'));
    await settle();

    expect(await screen.findByText('No story yet')).toBeTruthy();
  });

  it('opens settings and renders the controls', async () => {
    render(<TestApp repositories={repositories} />);
    await settle();

    fireEvent.press(screen.getByTestId('menu-settings'));
    await settle();

    expect(await screen.findByTestId('speed-normal')).toBeTruthy();
    expect(screen.getByTestId('toggle-ambience')).toBeTruthy();
    expect(screen.getByTestId('toggle-motion')).toBeTruthy();
  });
});

describe('the diary with entries', () => {
  it('lists collected entries and filters them by search', async () => {
    await seedSave();
    render(<TestApp repositories={repositories} />);
    await settle();

    fireEvent.press(screen.getByTestId('menu-diary'));
    await settle();

    // All three seeded entries are present.
    expect(await screen.findByText('Waking')).toBeTruthy();
    expect(screen.getByText('A ticket stub')).toBeTruthy();
    // Twice: once as the entry's title, once as the character credited on it.
    expect(screen.getAllByText('Ellis Vance').length).toBeGreaterThan(0);

    fireEvent.changeText(screen.getByTestId('diary-search'), 'ticket');
    await settle();

    expect(screen.getByText('A ticket stub')).toBeTruthy();
    expect(screen.queryByText('Waking')).toBeNull();
  });

  it('filters by type', async () => {
    await seedSave();
    render(<TestApp repositories={repositories} />);
    await settle();

    fireEvent.press(screen.getByTestId('menu-diary'));
    await settle();
    fireEvent.press(screen.getByTestId('diary-filter-toggle'));
    await settle();
    fireEvent.press(screen.getByTestId('type-item'));
    await settle();

    // `d_ticket` is the only seeded item; the memory and the person drop out.
    expect(screen.getByText('A ticket stub')).toBeTruthy();
    expect(screen.queryByText('Waking')).toBeNull();
    expect(screen.queryAllByText('Ellis Vance')).toHaveLength(0);
  });

  it('shows a distinct empty state when filters exclude everything', async () => {
    await seedSave();
    render(<TestApp repositories={repositories} />);
    await settle();

    fireEvent.press(screen.getByTestId('menu-diary'));
    await settle();
    fireEvent.changeText(screen.getByTestId('diary-search'), 'zzzznotathing');
    await settle();

    expect(screen.getByText('Nothing matches')).toBeTruthy();
  });
});

describe('the characters screen with NPCs met', () => {
  it('lists the people met and their relationship state', async () => {
    await seedSave();
    render(<TestApp repositories={repositories} />);
    await settle();

    fireEvent.press(screen.getByTestId('menu-characters'));
    await settle();

    expect(await screen.findByTestId('npc-card-ellis')).toBeTruthy();
    expect(screen.getByTestId('npc-card-margo')).toBeTruthy();
    // Ruth has not appeared yet, so she is not on the screen at all.
    expect(screen.queryByTestId('npc-card-ruth')).toBeNull();
    expect(screen.getByText('Wren')).toBeTruthy();
  });
});

describe('the chapter list', () => {
  it('marks a finished chapter and locks the ones ahead', async () => {
    await seedSave();
    render(<TestApp repositories={repositories} />);
    await settle();

    fireEvent.press(screen.getByTestId('menu-chapters'));
    await settle();

    expect(await screen.findByTestId('chapter-card-ch1')).toBeTruthy();
    expect(screen.getByText('Finished')).toBeTruthy();
    expect(screen.getByText('In progress')).toBeTruthy();
    // Chapter 4 is still gated behind chapter 3.
    expect(screen.getByText('Finish chapter 3 first')).toBeTruthy();
  });
});

describe('playing a chapter', () => {
  it('creates a character and lands in chapter one with prose on screen', async () => {
    render(<TestApp repositories={repositories} />);
    await settle();

    fireEvent.press(screen.getByTestId('menu-new'));
    await settle();

    fireEvent.changeText(screen.getByTestId('name-input'), 'Wren');
    await settle();

    fireEvent.press(screen.getByTestId('creator-confirm'));
    await act(async () => {
      jest.advanceTimersByTime(400);
    });

    // The chapter loads and the first node renders. The cold open is still fading over the top,
    // but the prose beneath it must already be mounted.
    await waitFor(() => {
      expect(screen.getByTestId('story-advance')).toBeTruthy();
    });

    // Let the typewriter finish so the text is fully revealed.
    await act(async () => {
      jest.advanceTimersByTime(6000);
    });

    expect(screen.getByText(/Cold first/)).toBeTruthy();
  }, 30000);

  it('saves progress so the menu offers a resume afterwards', async () => {
    render(<TestApp repositories={repositories} />);
    await settle();

    fireEvent.press(screen.getByTestId('menu-new'));
    await settle();
    fireEvent.press(screen.getByTestId('creator-confirm'));
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    await waitFor(() => expect(screen.getByTestId('story-advance')).toBeTruthy());

    const saved = await repositories.saves.load();
    expect(saved).not.toBeNull();
    expect(saved!.position?.chapter).toBe('ch1');
  }, 30000);
});

describe('the corrupted-save recovery flow', () => {
  it('renders the error state and rebuilds on request', async () => {
    // Stand in for what a truncated database file looks like to `diagnose()`.
    repositories.breakWith(['Missing tables: diary_entries']);

    render(<TestApp repositories={repositories} />);
    await settle();

    expect(await screen.findByText('Something in the city has come loose')).toBeTruthy();
    // The specific problem is named, not a generic apology.
    expect(screen.getByText(/diary_entries/)).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Start over with a clean save'));
    await act(async () => {
      jest.advanceTimersByTime(300);
    });

    // Recovery lands back on a working menu.
    await waitFor(() => {
      expect(screen.getByTestId('menu-new')).toBeTruthy();
    });
  });
});

/** The minimum provider tree a lone component needs — `Pressed` reads the haptics setting. */
function Providers({ children }: { children: React.ReactNode }) {
  return (
    <RepositoryProvider repositories={repositories}>
      <SettingsProvider>{children}</SettingsProvider>
    </RepositoryProvider>
  );
}

describe('pressables carry their own layout style', () => {
  /**
   * Regression test for a bug that shipped to a device before it was caught.
   *
   * `Pressed` used to wrap a plain Pressable around an inner Animated.View and put the caller's
   * style on the inner view. A layout style like `flex: 1` then landed on the child rather than
   * on the element that is actually the row item, and the label collapsed to zero width — the
   * two paired buttons on the menu rendered as bare icons.
   *
   * A render tree cannot measure layout, so this asserts the structural property instead: the
   * style the caller passes must end up on the same node that handles the press.
   */
  it('puts the caller style on the pressable itself, not on an inner view', () => {
    const { getByTestId } = render(
      <Providers>
        <Pressed style={{ flex: 1 }} testID="target" accessibilityLabel="Target">
          <Text>Label</Text>
        </Pressed>
      </Providers>,
    );

    const node = getByTestId('target');
    const style = Array.isArray(node.props.style) ? node.props.style.flat() : [node.props.style];
    expect(style.some((s: Record<string, unknown> | undefined) => s && s.flex === 1)).toBe(true);
  });

  it('renders a button label alongside its icon', () => {
    render(
      <Providers>
        <Button
          label="Characters"
          icon={<Text>icon</Text>}
          style={{ flex: 1 }}
          testID="flexed-button"
        />
      </Providers>,
    );
    // The label must survive being placed in a flexed row.
    expect(screen.getByText('Characters')).toBeTruthy();
  });
});
