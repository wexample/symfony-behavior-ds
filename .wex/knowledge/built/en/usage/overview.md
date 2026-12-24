## What it is

The editor of a tree of decision (symfony-behavior's `BehaviorTreeInputType`), drawn on a stage (symfony-stage): `behavior-tree-input`, a form's field.

## The editor

The root on the left, each node's children in the column after it, in the order they are read; the links between them drawn by `stage-links`. A node picked is set in an inspector — beside the stage, or under it in a narrow room —: its name, its inversion, a composite's kind, a subtree's tree, a leaf's settings — the fields its type declares, as the catalog describes it —, the conditions read before it (decorators); what it holds added, moved, wrapped in a composite, taken off. The field's value is the tree's JSON, written again at each change; an empty field offers a first node.

It reads its catalog's description at `behavior_catalog` and draws the tree once it has it: each node by its type's name, a leaf's settings summed up on its card — each as its field shows it, its default for a setting it does not hold. A leaf type described `offered: false` is drawn and set, never offered.

The stage is opened scaled to what it holds (`auto-fit`), zoomable between half and full size.

| Prop | What it is |
|---|---|
| `modelValue` | The tree's JSON |
| `catalog` | The catalog's name (BehaviorCatalogRegistry) |
| `name`, `label`, `help`, `errors`, `readonly` | As any field |
| `trace` | A reading's trace, `[{ id, status, value }]`: each node lit by its answer, the value a leaf read beside it |

## A page using it

A page drawing a form by its definitions (the design system's `dynamic-form`) hands it the component for the variant, with the catalog its field names:

```ts
import BehaviorTreeInput from '@wexample/symfony-behavior-ds/components/behavior-tree-input/behavior-tree-input.vue';

export const fieldComponents = {
  behavior_tree: {
    component: BehaviorTreeInput,
    props: (field: { name: string }) => ({ catalog: CATALOGS[field.name] })
  }
};
```

```twig
<dynamic-form :form="form" :field-components="fieldComponents">
```

and requires it in its template: `vue_require(render_pass, '@WexampleSymfonyBehaviorDsBundle/components/behavior-tree-input')`.

## The helper

`assets/js/Helper/BehaviorTreeHelper.ts`: a tree read and written (`behaviorTreeParse`, `behaviorTreeWrite`), its nodes found, added, moved, wrapped, unwrapped, taken off, their decorators set — each change a new tree —, its links and its layout. Pure, tested on its own: `node --experimental-strip-types --test tests/js/BehaviorTreeHelper.test.ts`.
