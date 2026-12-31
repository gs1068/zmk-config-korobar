import { type Behavior, type BehaviorBinding, describeBinding, isTransparent, type Keymap } from "../korobar/keymap";

interface Props {
  binding: BehaviorBinding;
  inherited: BehaviorBinding | undefined;
  behaviors: readonly Behavior[];
  keymap: Keymap;
}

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
