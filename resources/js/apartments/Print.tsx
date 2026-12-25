import {
    TreeDeciduous,
    Castle,
    Send,
    Hourglass,
    UsersRound,
    Flame,
    Star,
    KeyRound,
    FerrisWheel,
    Telescope,
    Moon,
    PartyPopper,
} from 'lucide-react';

const motifs = [
    TreeDeciduous,
    Castle,
    Send,
    Hourglass,
    UsersRound,
    Flame,
    Star,
    KeyRound,
    FerrisWheel,
    Telescope,
    Moon,
    PartyPopper,
];
const inks = ['#175b48', '#92421e', '#194b63', '#713c4e', '#914421', '#263f5d'];
export default function Print({ axis, high }: { axis: number; high: boolean }) {
    const Motif = motifs[axis * 2 + Number(!high)];
    const ink = inks[axis];
    const sky = high ? '#e5edce' : '#ffe0b4';
    return (
        <svg aria-hidden viewBox="0 0 300 140" fill="none">
            <rect width="300" height="140" fill={sky} />
            <g fill={ink}>
                <path opacity=".18" d="M0 85 45 49 83 80 163 52 220 72 268 39 300 56V140H0Z" />
                <path opacity=".34" d="M0 85Q40 60 160 104T300 70V140H0Z" />
                <path d="M0 109Q50 130 133 112T300 105V140H0Z" />
            </g>
            <circle cx="150" cy="66" r="52" fill="#fff7df" stroke={ink} strokeWidth="1.4" />
            <circle cx="150" cy="66" r="46" stroke={ink} strokeDasharray="1 4" />
            <Motif x="119" y="35" width="62" height="62" stroke={ink} strokeWidth="1.25" />
            <g stroke={ink} strokeWidth="1.5">
                <path d="M44 20v16M36 28h16m180 4v16m-8-8h16m14-29v9m-4.5-4.5h9M75 45v9m-4.5-4.5h9" />
            </g>
            <path stroke={sky} strokeWidth="2" d="M12 130h43m13-4h19m103-6h28m15 8h45" />
        </svg>
    );
}
