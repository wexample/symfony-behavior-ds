import type { StageLayout, StageLayoutItem, StageLayoutPlace } from '@wexample/symfony-stage/js/Helper/StageLayout';

// A tree of decision as its editor holds it — the JSON a tree is written in
// (php-behavior, wexample-behavior) —, and what the editor does to it: read,
// walked, a node added, taken off, moved among its siblings, wrapped in a
// composite; laid on a stage, the root on the left, each node's children in
// the column after it, one under the other in their order. Every change gives
// a new tree, the one handed left as it was.

export const BEHAVIOR_SEQUENCE = 'sequence';
export const BEHAVIOR_SELECTOR = 'selector';
export const BEHAVIOR_SUBTREE = 'subtree';
export const BEHAVIOR_COMPOSITES = [BEHAVIOR_SEQUENCE, BEHAVIOR_SELECTOR];

export type BehaviorDecoratorData = {
  id: string;
  type: string;
  label?: string;
  settings?: Record<string, any>;
  invert?: boolean;
};

export type BehaviorNodeData = BehaviorDecoratorData & {
  children?: BehaviorNodeData[];
  decorators?: BehaviorDecoratorData[];
};

export type BehaviorTreeData = { root: BehaviorNodeData };

// A node where it stands: its parent's id (none for the root), its place among
// its siblings, how deep it is.
export type BehaviorNodePlace = { node: BehaviorNodeData; parent: string | null; index: number; depth: number };

export function behaviorTreeIsComposite(node: BehaviorNodeData): boolean {
  return BEHAVIOR_COMPOSITES.includes(node.type);
}

// A tree as a field holds it, its JSON: none for an empty field, or one that is
// no tree.
export function behaviorTreeParse(text: string | null | undefined): BehaviorTreeData | null {
  if (!text || !text.trim()) {
    return null;
  }

  try {
    const tree = JSON.parse(text);

    return tree && typeof tree === 'object' && tree.root && typeof tree.root === 'object' ? tree : null;
  } catch {
    return null;
  }
}

export function behaviorTreeWrite(tree: BehaviorTreeData | null): string {
  return tree ? JSON.stringify(tree) : '';
}

// Every node, the root first, each before its children, in their order.
export function behaviorTreePlaces(tree: BehaviorTreeData | null): BehaviorNodePlace[] {
  const places: BehaviorNodePlace[] = [];
  const visit = (node: BehaviorNodeData, parent: string | null, index: number, depth: number): void => {
    places.push({ node, parent, index, depth });
    (behaviorTreeIsComposite(node) ? node.children ?? [] : []).forEach((child, at) => visit(child, node.id, at, depth + 1));
  };

  if (tree) {
    visit(tree.root, null, 0, 0);
  }

  return places;
}

export function behaviorTreeFind(tree: BehaviorTreeData | null, id: string): BehaviorNodePlace | null {
  return behaviorTreePlaces(tree).find((place) => place.node.id === id) ?? null;
}

// The ids a tree uses, its nodes' and its decorators' alike: one id each.
export function behaviorTreeIds(tree: BehaviorTreeData | null): Set<string> {
  const ids = new Set<string>();

  behaviorTreePlaces(tree).forEach(({ node }) => {
    ids.add(node.id);
    (node.decorators ?? []).forEach((decorator) => ids.add(decorator.id));
  });

  return ids;
}

// An id no node nor decorator of the tree has yet.
export function behaviorTreeNewId(tree: BehaviorTreeData | null, random: () => number = Math.random): string {
  const ids = behaviorTreeIds(tree);
  let id: string;

  do {
    id = 'n' + Math.floor(random() * 36 ** 6).toString(36).padStart(6, '0');
  } while (ids.has(id));

  return id;
}

// The tree with one node changed — `change` given the node, giving it back —,
// every other node the same.
function behaviorTreeMap(tree: BehaviorTreeData, id: string, change: (node: BehaviorNodeData) => BehaviorNodeData): BehaviorTreeData {
  const visit = (node: BehaviorNodeData): BehaviorNodeData => {
    if (node.id === id) {
      return change(node);
    }

    return node.children ? { ...node, children: node.children.map(visit) } : node;
  };

  return { ...tree, root: visit(tree.root) };
}

// A node's own fields set — its label, its type, its settings, its inversion —;
// a field set to undefined taken off.
export function behaviorTreeUpdate(tree: BehaviorTreeData, id: string, patch: Partial<BehaviorNodeData>): BehaviorTreeData {
  return behaviorTreeMap(tree, id, (node) => {
    const changed: Record<string, any> = { ...node, ...patch };
    Object.keys(changed).forEach((key) => changed[key] === undefined && delete changed[key]);

    return changed as BehaviorNodeData;
  });
}

// A child added to a composite, last; or at that place among its children.
export function behaviorTreeAddChild(tree: BehaviorTreeData, parent: string, child: BehaviorNodeData, at?: number): BehaviorTreeData {
  return behaviorTreeMap(tree, parent, (node) => {
    const children = [...(node.children ?? [])];
    children.splice(at ?? children.length, 0, child);

    return { ...node, children };
  });
}

// A node taken off with everything under it; the root taken off, no tree left.
export function behaviorTreeRemove(tree: BehaviorTreeData, id: string): BehaviorTreeData | null {
  if (tree.root.id === id) {
    return null;
  }

  const place = behaviorTreeFind(tree, id);

  if (!place || place.parent === null) {
    return tree;
  }

  return behaviorTreeMap(tree, place.parent, (node) => ({ ...node, children: (node.children ?? []).filter((child) => child.id !== id) }));
}

// A node moved among its siblings — `by` places, before (-) or after (+) —, as
// far as they go: what a sequence reads first, what a selector tries first.
export function behaviorTreeMove(tree: BehaviorTreeData, id: string, by: number): BehaviorTreeData {
  const place = behaviorTreeFind(tree, id);

  if (!place || place.parent === null) {
    return tree;
  }

  return behaviorTreeMap(tree, place.parent, (node) => {
    const children = [...(node.children ?? [])];
    const to = Math.max(0, Math.min(children.length - 1, place.index + by));
    const [moved] = children.splice(place.index, 1);
    children.splice(to, 0, moved);

    return { ...node, children };
  });
}

// A node put inside a composite of that type, which takes its place: a
// condition joined to others in a sequence, given alternatives in a selector.
export function behaviorTreeWrap(tree: BehaviorTreeData, id: string, type: string, wrapperId: string): BehaviorTreeData {
  return behaviorTreeMap(tree, id, (node) => ({ id: wrapperId, type, children: [node] }));
}

// A composite holding one child taken away, the child in its place.
export function behaviorTreeUnwrap(tree: BehaviorTreeData, id: string): BehaviorTreeData {
  return behaviorTreeMap(tree, id, (node) => (behaviorTreeIsComposite(node) && node.children?.length === 1 ? node.children[0] : node));
}

// A decorator set on a node, last.
export function behaviorTreeAddDecorator(tree: BehaviorTreeData, id: string, decorator: BehaviorDecoratorData): BehaviorTreeData {
  return behaviorTreeMap(tree, id, (node) => ({ ...node, decorators: [...(node.decorators ?? []), decorator] }));
}

// A decorator of a node changed; a field set to undefined taken off.
export function behaviorTreeUpdateDecorator(tree: BehaviorTreeData, id: string, decoratorId: string, patch: Partial<BehaviorDecoratorData>): BehaviorTreeData {
  return behaviorTreeMap(tree, id, (node) => ({
    ...node,
    decorators: (node.decorators ?? []).map((decorator) => {
      if (decorator.id !== decoratorId) {
        return decorator;
      }

      const changed: Record<string, any> = { ...decorator, ...patch };
      Object.keys(changed).forEach((key) => changed[key] === undefined && delete changed[key]);

      return changed as BehaviorDecoratorData;
    }),
  }));
}

// A decorator taken off a node; none left, the node holds none.
export function behaviorTreeRemoveDecorator(tree: BehaviorTreeData, id: string, decoratorId: string): BehaviorTreeData {
  return behaviorTreeMap(tree, id, (node) => {
    const decorators = (node.decorators ?? []).filter((decorator) => decorator.id !== decoratorId);
    const changed: BehaviorNodeData = { ...node, decorators };

    if (!decorators.length) {
      delete changed.decorators;
    }

    return changed;
  });
}

// What joins a node to each of its children, for the stage's links.
export function behaviorTreeLinks(tree: BehaviorTreeData | null): { id: string; from: string; to: string }[] {
  return behaviorTreePlaces(tree)
    .filter((place) => place.parent !== null)
    .map((place) => ({ id: `${place.parent}>${place.node.id}`, from: place.parent as string, to: place.node.id }));
}

// Where each node stands on the stage, given the size each takes: the root on
// the left, a column each level, as wide as its widest node; each childless
// node under the last one laid, a parent at the height of its first child —
// pushed down past what is above, its children with it.
export function behaviorTreeLayout(tree: BehaviorTreeData | null, { gapX = 32, gapY = 16 }: { gapX?: number; gapY?: number } = {}): StageLayout {
  return (items: StageLayoutItem[]) => {
    const sizes = new Map(items.map((item) => [item.id, item]));
    const places = behaviorTreePlaces(tree).filter((place) => sizes.has(place.node.id));
    const widths: number[] = [];

    places.forEach((place) => {
      widths[place.depth] = Math.max(widths[place.depth] ?? 0, sizes.get(place.node.id)!.width);
    });

    const xs: number[] = [];
    widths.reduce((x, width, depth) => {
      xs[depth] = x;

      return x + width + gapX;
    }, 0);

    const laid = new Map<string, StageLayoutPlace>();
    let next = 0;
    const lay = (node: BehaviorNodeData, depth: number): void => {
      const size = sizes.get(node.id);

      if (!size) {
        return;
      }

      const children = (behaviorTreeIsComposite(node) ? node.children ?? [] : []).filter((child) => sizes.has(child.id));
      const y = next;

      if (children.length) {
        children.forEach((child) => lay(child, depth + 1));
      }

      laid.set(node.id, { x: xs[depth], y });
      next = Math.max(next, y + size.height + gapY);
    };

    if (tree) {
      lay(tree.root, 0);
    }

    return laid;
  };
}
