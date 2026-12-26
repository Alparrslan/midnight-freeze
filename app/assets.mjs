// Media is always resolved inside this copy of the application.
const slots = new Map();

function group(folder, format, ids) {
    for (const id of ids.split(/\s+/)) {
        const path = 'assets/' + folder + '/' + id + '.' + format;
        slots.set(id, { path, format, url: new URL('../' + path, import.meta.url).href });
    }
}

group('images', 'png', `G01_Main_City G02_Clock_Tower G03_Crowd_Scene G04_Frozen_City
    G05_Frozen_Clock_Tower G06_Partially_Restored_City G07_Fireworks_Celebration G08_Grand_2027_Finale`);
group('animations', 'mp4', `A01_City_Approach A02_Crowd_Animation A03_Time_Freeze
    A05_Street_Lights_Restoration A07_Buildings_Restoration A08_Ice_Break
    A09_Midnight_Clock_Transition A10_Fireworks_Celebration A11_Grand_2027_Finale`);
group('animations', 'png', `A04_Energy_Ring A04_Failure_Burst A04_Moving_Orb
    A04_Success_Burst A04_Target_Arc`);
group('animations', 'webm', 'A06_Snowfall_Activation A06_Snowfall_Loop');
group('audio/music', 'wav', 'S01_ACE_Opening S01_ACE_Freeze S01_ACE_Gameplay_Loop S01_ACE_Finale');
group('audio/sfx', 'wav', `S02_Clock_Tick S03_Time_Freeze S04_Blink_Success S05_Blink_Failure
    S06_Ice_Break S07_Fireworks S08_Midnight_Bell S09_Crowd_Celebration`);

export const mediaPaths = Array.from(slots.values(), item => item.path);
export const audioPaths = mediaPaths.filter(file => file.startsWith('assets/audio/'));
export function asset(id) {
    const item = slots.get(id);
    if (!item) throw new Error('Unknown game media slot');
    return item;
}

// Clock coordinates are in the artwork's native pixel grid.
Object.assign(asset('G05_Frozen_Clock_Tower'), { width: 3840, height: 2160 });
export const alignment = {
    A04: {
        center_3840x2160: [1921, 1159],
        radius_3840x2160: 460,
        ring_pivot: [512, 512],
        sector_clockwise_degrees_from_12: [22.5, 67.5],
    },
};
