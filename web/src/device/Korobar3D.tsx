import { CameraControls, ContactShadows, Environment, Lightformer, useGLTF } from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame } from "@react-three/fiber";
import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { type Face, isPartId, type PartId, PARTS } from "../korobar/parts";
import { ORIENT } from "../korobar/settings";
import type { BodyColour, View } from "./views";

const MODEL_URL = `${import.meta.env.BASE_URL}model/korobar.glb`;
const CX = -11; /* 外形の x の真ん中（−55.55〜33.45） */
const BALL_Z = 14.1; /* 玉の頂点 26.6 − 半径 12.5 */
const SIDE_BUTTON_Z = 17.5 * 0.47;

const ANCHORS: Record<PartId, [number, number, number]> = {
  left_click: [-23.55, 0, 22.5],
  right_click: [23.55, 0, 22.5],
  knob: [-43.4, 0, 22],
  ball: [0, 0, 27.5],
  far_left: [-38.15, 19, SIDE_BUTTON_Z],
  far_right: [-20.55, 19, SIDE_BUTTON_Z],
  back: [19.5, 19, SIDE_BUTTON_Z],
  near_left: [-38.15, -19, SIDE_BUTTON_Z],
  near_right: [-20.55, -19, SIDE_BUTTON_Z],
  forward: [19.5, -19, SIDE_BUTTON_Z],
};

const VIEWS: Record<View, { pos: [number, number, number]; target: [number, number, number] }> = {
  home: { pos: [CX + 55, 120, 165], target: [CX, 6, 0] },
  top: { pos: [CX, 190, 85], target: [CX, 8, 0] },
  near: { pos: [CX + 10, 55, 180], target: [CX, 6, 0] },
  far: { pos: [CX - 10, 90, -175], target: [CX, 6, 0] },
};

const ORIENT_ANGLE: Readonly<Record<number, number>> = {
  [ORIENT.RIGHT]: 0,
  [ORIENT.LEFT]: Math.PI,
  [ORIENT.VERTICAL]: Math.PI / 2,
};
const angleOf = (orient: number) => ORIENT_ANGLE[orient] ?? 0;
const PIVOT = new THREE.Vector3(CX, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

/* 模型は z が上、three.js は y が上 */
const toThree = ([x, y, z]: [number, number, number]): [number, number, number] => [x, z, -y];

/* ANCHORS のキーの順が Tab で移る順 */
const PIN_IDS: readonly PartId[] = Object.keys(ANCHORS).filter(isPartId);
const ANCHOR_AT: Readonly<Record<PartId, THREE.Vector3>> = {
  left_click: new THREE.Vector3(...toThree(ANCHORS.left_click)),
  right_click: new THREE.Vector3(...toThree(ANCHORS.right_click)),
  knob: new THREE.Vector3(...toThree(ANCHORS.knob)),
  ball: new THREE.Vector3(...toThree(ANCHORS.ball)),
  far_left: new THREE.Vector3(...toThree(ANCHORS.far_left)),
  far_right: new THREE.Vector3(...toThree(ANCHORS.far_right)),
  back: new THREE.Vector3(...toThree(ANCHORS.back)),
  near_left: new THREE.Vector3(...toThree(ANCHORS.near_left)),
  near_right: new THREE.Vector3(...toThree(ANCHORS.near_right)),
  forward: new THREE.Vector3(...toThree(ANCHORS.forward)),
};
const FACE_NORMAL: Readonly<Record<Face, THREE.Vector3>> = {
  top: new THREE.Vector3(0, 1, 0),
  near: new THREE.Vector3(0, 0, 1),
  far: new THREE.Vector3(0, 0, -1),
};

const BODY = {
  white: { color: "#eeece8", roughness: 0.5 },
  black: { color: "#2a2a2e", roughness: 0.62 },
};

/* instanceof で狭めると Mesh の型の引数が any になるので、既定の型の Mesh として狭める */
function isMesh(o: THREE.Object3D): o is THREE.Mesh {
  return o instanceof THREE.Mesh;
}

interface Props {
  colour: BodyColour;
  selected: PartId | null;
  labels: Partial<Record<PartId, string>>;
  onSelect?: ((id: PartId) => void) | undefined;
  interactive?: boolean;
  spin?: boolean;
  view?: View;
  orient?: number;
  tight?: boolean;
}

interface PinPlace {
  x: number;
  y: number;
  visible: boolean;
}
type Places = Partial<Record<PartId, PinPlace>>;

export function Korobar3D(props: Props) {
  const [hover, setHover] = useState<PartId | null>(null);
  const places = useRef<Places>({});
  /* 親の ref は親の関数からだけ書く（react-hooks の規則） */
  const publish = useCallback((id: PartId, place: PinPlace) => {
    places.current[id] = place;
  }, []);
  return (
    <div className="korobar-3d-wrap">
      <Canvas
        className="korobar-3d"
        shadows
        dpr={[1, 2]}
        camera={{ fov: 30, near: 1, far: 2000, position: toThree([CX + 40, -125, 95]) }}
        gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping }}
      >
        <Suspense fallback={null}>
          <Scene {...props} hover={hover} setHover={setHover} publish={publish} />
        </Suspense>
      </Canvas>
      {props.interactive !== false && (
        <Pins
          places={places}
          hover={hover}
          setHover={setHover}
          selected={props.selected}
          labels={props.labels}
          onSelect={props.onSelect}
        />
      )}
    </div>
  );
}

interface SceneProps extends Props {
  hover: PartId | null;
  setHover: Dispatch<SetStateAction<PartId | null>>;
  publish: (id: PartId, place: PinPlace) => void;
}

function Scene({
  colour,
  selected,
  onSelect,
  interactive = true,
  spin = false,
  view = "home",
  tight = false,
  orient = 0,
  hover,
  setHover,
  publish,
}: SceneProps) {
  const controls = useRef<CameraControls>(null);
  const scratch = useMemo(
    () => ({
      at: new THREE.Vector3(),
      normal: new THREE.Vector3(),
      toCamera: new THREE.Vector3(),
      v: new THREE.Vector3(),
    }),
    [],
  );

  useFrame(({ camera, size }) => {
    if (!interactive) return;
    const { at, normal, toCamera, v } = scratch;
    const angle = angleOf(orient);
    for (const id of PIN_IDS) {
      at.copy(ANCHOR_AT[id]).sub(PIVOT).applyAxisAngle(Y_AXIS, angle).add(PIVOT);
      normal.copy(FACE_NORMAL[PARTS[id].face]).applyAxisAngle(Y_AXIS, angle);
      const facing = toCamera.copy(camera.position).sub(at).dot(normal) > 0;
      v.copy(at).project(camera);
      publish(id, {
        x: ((v.x + 1) / 2) * size.width,
        y: ((1 - v.y) / 2) * size.height,
        visible: facing && v.z < 1,
      });
    }
  });
  const { scene } = useGLTF(MODEL_URL);

  const meshes = useMemo(() => {
    const out: { name: string; geometry: THREE.BufferGeometry }[] = [];
    scene.traverse((o) => {
      if (isMesh(o)) {
        /* 30° を超える折れで法線を分ける。 平らな面と R の陰影が混ざると筋になる */
        out.push({ name: o.name, geometry: toCreasedNormals(o.geometry, (30 * Math.PI) / 180) });
      }
    });
    return out;
  }, [scene]);

  useEffect(() => {
    const v = VIEWS[view];
    const k = tight ? 0.62 : 1;
    const [tx, ty, tz] = v.target;
    const [px, py, pz] = v.pos;
    void controls.current?.setLookAt(tx + (px - tx) * k, ty + (py - ty) * k, tz + (pz - tz) * k, tx, ty, tz, true);
  }, [view, tight]);

  useEffect(() => {
    document.body.style.cursor = hover && interactive ? "pointer" : "";
    return () => {
      document.body.style.cursor = "";
    };
  }, [hover, interactive]);

  const body = BODY[colour];
  const pointer = (part: PartId | null) =>
    interactive && part
      ? {
          onPointerOver: (e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation();
            setHover(part);
          },
          onPointerOut: () => setHover((h) => (h === part ? null : h)),
          onClick: (e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            onSelect?.(part);
          },
        }
      : {};

  return (
    <>
      <Environment resolution={256}>
        <Lightformer intensity={2.2} position={[0, 6, 4]} scale={[10, 4, 1]} />
        <Lightformer intensity={1.2} position={[-6, 2, -2]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer intensity={0.8} position={[6, 3, -4]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="ring" color="#ffffff" intensity={1.5} position={[0, 8, 0]} scale={4} />
        <Lightformer intensity={5} position={[0, 2.5, -8]} scale={[16, 0.5, 1]} />
        <Lightformer intensity={3.5} position={[-9, 1.5, 2]} rotation-y={Math.PI / 2} scale={[12, 0.4, 1]} />
      </Environment>
      <directionalLight position={[60, 160, 80]} intensity={1.8} castShadow shadow-mapSize={[2048, 2048]} />
      <directionalLight position={[-50, 90, -170]} intensity={2.4} />
      <directionalLight position={[170, 40, 20]} intensity={0.9} />
      <ambientLight intensity={0.25} />

      <group position={[CX, 0, 0]} rotation-y={angleOf(orient)}>
        {/* 影も本体と一緒に回す（外に置くと縦置きで影がずれる） */}
        <ContactShadows position={[0, -0.05, 0]} scale={180} blur={2.2} far={30} opacity={0.85} resolution={1024} />
        <group position={[-CX, 0, 0]}>
          <group rotation-x={-Math.PI / 2}>
            {meshes.map(({ name, geometry }) => {
              const part = isPartId(name) ? name : null;
              const lit = part !== null && (part === selected || part === hover);
              const isKnob = name === "knob";
              return (
                <mesh key={name} geometry={geometry} castShadow receiveShadow {...pointer(part)}>
                  <meshPhysicalMaterial
                    color={isKnob ? "#141416" : body.color}
                    roughness={isKnob ? 0.55 : body.roughness}
                    metalness={0}
                    clearcoat={0}
                    sheen={isKnob ? 0 : 0.35}
                    sheenRoughness={0.8}
                    sheenColor="#5a5c62"
                    specularIntensity={0.45}
                    emissive={lit ? "#ff3b1f" : "#000000"}
                    emissiveIntensity={part === selected ? 0.1 : 0.05}
                  />
                </mesh>
              );
            })}
            <mesh position={[0, 0, BALL_Z]} castShadow {...pointer("ball")}>
              <sphereGeometry args={[12.5, 96, 64]} />
              <meshPhysicalMaterial
                color="#8e1b12"
                roughness={0.32}
                clearcoat={0.6}
                clearcoatRoughness={0.22}
                emissive={selected === "ball" || hover === "ball" ? "#ff3b1f" : "#000"}
                emissiveIntensity={selected === "ball" ? 0.08 : 0.04}
              />
            </mesh>
          </group>
        </group>
      </group>

      <CameraControls
        ref={controls}
        minDistance={60}
        maxDistance={320}
        minPolarAngle={0.05}
        maxPolarAngle={Math.PI / 2 - 0.08}
        smoothTime={0.45}
        truckSpeed={0}
        enabled={interactive}
      />
      {spin && <Spin controls={controls} />}
    </>
  );
}

/* 位置は React を通さず毎フレーム DOM に直に書く */
function Pins({
  places,
  hover,
  setHover,
  selected,
  labels,
  onSelect,
}: {
  places: RefObject<Places>;
  hover: PartId | null;
  setHover: Dispatch<SetStateAction<PartId | null>>;
  selected: PartId | null;
  labels: Partial<Record<PartId, string>>;
  onSelect?: ((id: PartId) => void) | undefined;
}) {
  const refs = useRef<Partial<Record<PartId, HTMLButtonElement | null>>>({});
  useEffect(() => {
    let raf = 0;
    const step = () => {
      for (const id of PIN_IDS) {
        const el = refs.current[id];
        const at = places.current[id];
        if (!el) continue;
        if (!at) {
          el.style.visibility = "hidden";
          continue;
        }
        el.style.transform = `translate(-50%, -50%) translate(${at.x}px, ${at.y}px)`;
        el.style.visibility = at.visible ? "visible" : "hidden";
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [places]);
  return (
    <div className="pins">
      {PIN_IDS.map((id) => (
        <button
          key={id}
          ref={(el) => {
            refs.current[id] = el;
          }}
          className={`pin${selected === id ? " on" : ""}${hover === id ? " hover" : ""}`}
          style={{ visibility: "hidden" }}
          onClick={() => onSelect?.(id)}
          onPointerEnter={() => setHover(id)}
          onPointerLeave={() => setHover((h) => (h === id ? null : h))}
          aria-label={`${PARTS[id].name}: ${labels[id] ?? ""}`}
        >
          {labels[id] ?? PARTS[id].name}
        </button>
      ))}
    </div>
  );
}

function Spin({ controls }: { controls: RefObject<CameraControls | null> }) {
  useEffect(() => {
    let raf = 0;
    const step = () => {
      void controls.current?.rotate(0.0016, 0, false);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [controls]);
  return null;
}

useGLTF.preload(MODEL_URL);
