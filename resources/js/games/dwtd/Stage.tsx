import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { AnimationMixer, Box3, LoopOnce, Mesh, Vector3 } from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import shots from '../../../data/dwtd/shots.json';
import type { Game } from './core/game';

const files = import.meta.glob<string>('../../../game-assets/dwtd/{cast,stage}/*.glb', {
    eager: true,
    query: '?url',
    import: 'default',
});
function asset(name: string) {
    return files['../../../game-assets/dwtd/' + name + '.glb'];
}
function costume(role: string, age: number) {
    const suffix = age >= 70 ? '_elder' : age >= 55 ? '_senior' : role === 'king' && age >= 36 ? '_mature' : '';
    return asset('cast/' + role + suffix) ? role + suffix : role;
}

function Actor({
    model,
    action,
    x,
    z = 0,
    motion,
    scar,
}: {
    model: GLTF;
    action: string;
    x: number;
    z?: number;
    motion: boolean;
    scar: boolean;
}) {
    const actor = useMemo(() => {
        const root = model.scene.clone(true);
        root.traverse((node) => {
            if (node.name.includes('Scar')) node.visible = scar;
        });
        return root;
    }, [model, scar]);
    const mixer = useMemo(() => new AnimationMixer(actor), [actor]);
    const remaining = useRef(0);
    const invalidate = useThree((s) => s.invalidate);
    useEffect(() => {
        const idle = model.animations.find((a) => a.name === 'Royal_Idle');
        const gesture = model.animations.find((a) => a.name === action);
        if (idle) mixer.clipAction(idle).play();
        if (gesture && gesture !== idle) {
            const clip = mixer.clipAction(gesture).reset().setLoop(LoopOnce, 1);
            clip.play();
            if (!motion) mixer.update(gesture.duration * 0.48);
        }
        remaining.current = Math.max(2.2, gesture?.duration ?? 0);
        invalidate();
        return () => {
            mixer.stopAllAction();
            mixer.uncacheRoot(actor);
        };
    }, [action, actor, invalidate, mixer, model, motion]);
    useFrame((_, delta) => {
        if (motion && remaining.current > 0) {
            remaining.current -= Math.min(delta, 0.05);
            mixer.update(Math.min(delta, 0.05));
            invalidate();
        }
    });
    return (
        <group position={[x, 0, z]} rotation={[0, -x * 0.56, 0]}>
            <primitive object={actor} />
        </group>
    );
}
function Exhibit({ name, model }: { name: string; model: GLTF }) {
    const { scene } = model;
    const item = useMemo(() => {
        const prop = scene.getObjectByName(name)?.clone();
        if (!prop) return null;
        const bounds = new Box3().setFromObject(prop);
        const size = bounds.getSize(new Vector3()).length();
        if (!size) return null;
        const scale = (name === 'Door' ? 1.8 : 0.82) / size;
        prop.scale.multiplyScalar(scale);
        prop.position.sub(bounds.getCenter(new Vector3())).multiplyScalar(scale);
        return prop;
    }, [name, scene]);
    return item ? (
        <group position={[0, name === 'Door' ? 0.82 : 0.52, 0.24]} rotation={[0, 0.32, 0]}>
            <primitive object={item} />
        </group>
    ) : null;
}
interface Frame {
    capture?: () => void;
    speaker?: string;
    game: Game;
    line: number;
    reaction: boolean;
    motion: boolean;
}

// GLTF 캐시의 재질과 지오메트리에 이전 렌더러가 남지 않도록 무대를 닫을 때 GPU 자원을 해제한다.
function useStageResources(...models: (GLTF | GLTF[] | undefined)[]) {
    const loaded = useMemo(() => new Set<GLTF>(), []);
    useEffect(() => {
        for (const model of models.flat()) {
            if (model) loaded.add(model);
        }
    }, [loaded, models]);
    useEffect(
        () => () => {
            const resources = new Set<{ dispose(): void }>();
            for (const model of loaded) {
                model.scene.traverse((item) => {
                    if (!(item instanceof Mesh)) return;
                    resources.add(item.geometry);
                    for (const material of [item.material].flat()) resources.add(material);
                });
            }
            for (const resource of resources) resource.dispose();
            loaded.clear();
        },
        [loaded],
    );
}

function ContextStatus({ onLost }: { onLost: (lost: boolean) => void }) {
    const { gl, invalidate } = useThree();
    useEffect(() => {
        const canvas = gl.domElement;
        const lost = () => onLost(true);
        function restored() {
            onLost(false);
            // 대기 중에는 프레임을 그리지 않으므로 복귀 직후 한 번 갱신한다.
            invalidate();
        }
        canvas.addEventListener('webglcontextlost', lost);
        canvas.addEventListener('webglcontextrestored', restored);
        return () => {
            canvas.removeEventListener('webglcontextlost', lost);
            canvas.removeEventListener('webglcontextrestored', restored);
        };
    }, [gl, invalidate, onLost]);
    return null;
}

function Framing({
    focus,
    motion,
    crowd,
    capture,
}: Pick<Frame, 'motion' | 'capture'> & { focus: number; crowd: boolean }) {
    const { camera, size } = useThree();
    useEffect(() => {
        const x = motion ? focus * (size.width < 550 ? 0.46 : 0.22) : 0;
        camera.position.set(
            x,
            1.46,
            Math.max(5.05, ((crowd ? 8.8 : 6.7) * size.height) / size.width) + (x === 0 ? 0.55 : 0),
        );
        camera.lookAt(x, 1.08, 0);
    }, [camera, size, focus, motion, crowd]);
    useEffect(() => {
        if (!capture) return;
        const frame = requestAnimationFrame(() => capture());
        return () => cancelAnimationFrame(frame);
    }, [capture]);
    return null;
}
export default function Stage({
    game,
    line,
    reaction,
    motion,
    capture,
    speaker,
    message,
}: Frame & { message: string }) {
    const key = reaction ? game.log.at(-1)!.k : game.k;
    const [room, visitor, item, trace] = (shots as Record<string, string[]>)[key];
    const guest = visitor === 'bern' && game.flags.has('bern_gone') ? 'mir' : visitor;
    const role = speaker && speaker !== 'king' ? speaker : guest;
    const memorial = game.done && !reaction && (capture || (key === 'E200' ? line >= 3 : speaker !== 'king'));
    const age = reaction ? Math.floor(game.log.at(-1)!.day / 360) : game.age;
    const king = key.startsWith('P') ? 'night' : costume('king', age);
    const speaking = speaker === 'king';
    const fired = /^P1[0-7]$/.test(key);
    const animation = fired
        ? 'Surprise'
        : speaking
          ? 'Point'
          : key === 'P01' && line === 0
            ? 'Caught_Napping'
            : game.from
              ? 'Receive'
              : 'Royal_Idle';
    const crowd = key === 'P12';
    const focus = crowd ? 0 : speaker === 'king' ? -1 : speaker ? 1 : 0;

    // 모델별 캐시를 공유하되 로드 실패는 3D 렌더러 밖의 오류 경계에서 처리한다.
    const place = asset('stage/' + room);
    const objects = asset('stage/props');
    const sovereign = asset('cast/' + king);
    const visitorModel = asset('cast/' + costume(role, age));
    const extras = crowd ? [asset('cast/citizen'), asset('cast/veteran')] : [];
    useLoader.preload(GLTFLoader, objects);
    if (!memorial) useLoader.preload(GLTFLoader, sovereign);
    useLoader.preload(GLTFLoader, visitorModel);
    if (crowd) useLoader.preload(GLTFLoader, extras);

    const background = useLoader(GLTFLoader, place);
    const props = useLoader(GLTFLoader, objects);
    const monarch = useLoader(GLTFLoader, memorial ? [] : sovereign);
    const other = useLoader(GLTFLoader, visitorModel);
    const [citizen, veteran] = useLoader(GLTFLoader, extras);
    const set = useMemo(() => background.scene.clone(true), [background]);
    useStageResources(background, props, monarch, other, citizen, veteran);
    const [lost, setLost] = useState(false);

    return (
        <>
            {lost && <p role="status">{message}</p>}
            <Canvas
                dpr={[1, 1.5]}
                gl={{ preserveDrawingBuffer: !!capture }}
                frameloop="demand"
                camera={{ position: [0, 1.45, 5.6], fov: 30 }}
                onCreated={({ gl }) => gl.domElement.setAttribute('aria-hidden', 'true')}
                fallback={lost ? null : <p role="status">{message}</p>}
            >
                <ContextStatus onLost={setLost} />
                <Framing focus={focus} motion={motion} crowd={crowd} capture={capture} />
                <ambientLight intensity={1.38} />
                <directionalLight position={[-3, 5, 4]} intensity={2.1} color="#ffe7cb" />
                <directionalLight position={[4, 3, -2]} intensity={1.4} color="#b9daff" />
                {fired && <pointLight position={[0, 1.3, 1]} color="#ff5715" intensity={3} />}
                <primitive object={set} />
                {!Array.isArray(monarch) && (
                    <Actor
                        model={monarch}
                        x={-0.97}
                        action={reaction ? 'Seal' : animation}
                        motion={motion}
                        scar={game.flags.has('scar')}
                    />
                )}
                {role !== 'king' && (
                    <Actor
                        model={other}
                        x={0.97}
                        action={memorial || reaction ? 'Bow' : speaking ? 'Hesitate' : game.from ? 'Offer' : 'Report'}
                        motion={motion}
                        scar={false}
                    />
                )}
                {crowd && (
                    <>
                        <Actor model={citizen} x={-1.95} z={-0.85} action="Surprise" motion={motion} scar={false} />
                        <Actor model={veteran} x={1.95} z={-0.85} action="Point" motion={motion} scar={false} />
                    </>
                )}
                <Exhibit model={props} name={game.done && trace ? trace : item} />
            </Canvas>
        </>
    );
}
