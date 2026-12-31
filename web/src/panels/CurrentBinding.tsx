import { type Behavior, type BehaviorBinding, describeBinding, isTransparent, type Keymap } from "../korobar/keymap";

interface Props {
  binding: BehaviorBinding;
  /* キーボードの子機の層で「下の層と同じ」のとき、実際に効く割り当て */
  inherited: BehaviorBinding | undefined;
  behaviors: readonly Behavior[];
  keymap: Keymap;
}

/* いまの割り当て。 「下の層と同じ」なら、効いている直接の割り当てを添える */
export function CurrentBinding({ binding, inherited, behaviors, keymap }: Props) {
  return (
    <div className="binding-current">
      {inherited && isTransparent(binding, behaviors) ? (
        <>
          直接と同じ<span className="binding-sub">{describeBinding(inherited, behaviors, keymap)}</span>
        </>
      ) : (
        describeBinding(binding, behaviors, keymap)
      )}
    </div>
  );
}
