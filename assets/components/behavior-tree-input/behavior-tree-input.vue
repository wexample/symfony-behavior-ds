<script>
import Stage from '@wexample/symfony-stage/components/stage/stage.vue';
import StageLinks from '@wexample/symfony-stage/components/stage-links/stage-links.vue';
import DsButton from '@wexample/symfony-design-system/components/button/button.vue';
import DynamicField from '@wexample/symfony-design-system/components/form/dynamic-field/dynamic-field.vue';
import IconService from '@wexample/symfony-loader/js/Services/IconService';
import {
  BEHAVIOR_SELECTOR,
  BEHAVIOR_SEQUENCE,
  BEHAVIOR_SUBTREE,
  behaviorTreeAddChild,
  behaviorTreeAddDecorator,
  behaviorTreeFind,
  behaviorTreeIsComposite,
  behaviorTreeLayout,
  behaviorTreeLinks,
  behaviorTreeMove,
  behaviorTreeNewId,
  behaviorTreeParse,
  behaviorTreePlaces,
  behaviorTreeRemove,
  behaviorTreeRemoveDecorator,
  behaviorTreeUnwrap,
  behaviorTreeUpdate,
  behaviorTreeUpdateDecorator,
  behaviorTreeWrap,
  behaviorTreeWrite
} from '../../js/Helper/BehaviorTreeHelper';

const T = 'WexampleSymfonyBehaviorDsBundle.components.behavior-tree-input.behavior-tree-input::';

// The icons a node is drawn with, by what it is: a sequence reads on, a
// selector asks, a subtree stands for another tree, a leaf answers.
const ICONS = {
  [BEHAVIOR_SEQUENCE]: 'ph:bold/arrow-right',
  [BEHAVIOR_SELECTOR]: 'ph:bold/question',
  [BEHAVIOR_SUBTREE]: 'ph:bold/tree-structure',
  leaf: 'ph:bold/circle',
  decorator: 'ph:bold/funnel'
};

// A tree of decision as a form's field (symfony-behavior's
// BehaviorTreeInputType, `variant` `behavior_tree`), drawn on a stage: the
// root on the left, each node's children in the column after it, in the
// order they are read. A node picked is set beside the stage: its label, its
// inversion, its settings — the fields its type declares, as the catalog
// describes it (`catalog`, read at `behavior_catalog`) —, the conditions read
// before it (decorators); what it holds added, moved, wrapped, taken off. The
// field's value is the tree's JSON, written again at each change; an empty
// field, no tree, started from the type chosen.
//
// A reading's trace handed (`trace`, `[{ id, status, value }]`) lights what
// it went through: each node by its answer, the value a leaf read beside it.
export default {
  template: '#vue-template-wexample-symfony-behavior-ds-bundle-components-behavior-tree-input-behavior-tree-input',

  components: {
    DsButton,
    DynamicField,
    Stage,
    StageLinks
  },

  emits: ['update:modelValue'],

  props: {
    modelValue: {
      type: String,
      default: ''
    },
    // The catalog its trees are made of, by name (BehaviorCatalogRegistry).
    catalog: {
      type: String,
      required: true
    },
    name: {
      type: String,
      default: null
    },
    label: {
      type: String,
      default: null
    },
    help: {
      type: String,
      default: null
    },
    errors: {
      type: Array,
      default: () => []
    },
    readonly: {
      type: Boolean,
      default: false
    },
    trace: {
      type: Array,
      default: () => []
    }
  },

  data() {
    return {
      // The catalog as described: its leaf types, its named trees.
      described: null,
      failed: false,
      selection: [],
      // What a node gets added under it, a condition set on it, a root started from.
      adding: '',
      decorating: '',
      starting: ''
    };
  },

  computed: {
    tree() {
      return behaviorTreeParse(this.modelValue);
    },

    leaves() {
      return this.described?.leaves ?? [];
    },

    leafTypes() {
      return Object.fromEntries(this.leaves.map((leaf) => [leaf.type, leaf]));
    },

    places() {
      return behaviorTreePlaces(this.tree);
    },

    elements() {
      return this.places.map((place) => ({ id: place.node.id, kind: this.kindOf(place.node), x: 0, y: 0, node: place.node }));
    },

    links() {
      return behaviorTreeLinks(this.tree);
    },

    layout() {
      return behaviorTreeLayout(this.tree);
    },

    selectedPlace() {
      return this.selection.length === 1 ? behaviorTreeFind(this.tree, this.selection[0]) : null;
    },

    selected() {
      return this.selectedPlace?.node ?? null;
    },

    // What a node may hold, or a tree start from: the composites, a subtree
    // when the catalog names trees, every leaf type, by group.
    typeChoices() {
      const composites = [
        { value: BEHAVIOR_SEQUENCE, label: this.t('type.sequence') },
        { value: BEHAVIOR_SELECTOR, label: this.t('type.selector') },
        ...(this.described?.trees?.length ? [{ value: BEHAVIOR_SUBTREE, label: this.t('type.subtree') }] : [])
      ];

      return [{ label: this.t('group.composites'), options: composites }, ...this.leafGroups];
    },

    // The leaf types offered, by group: one kept for the trees holding it
    // (`offered: false`) drawn and set, never added again.
    leafGroups() {
      const groups = new Map();

      this.leaves.filter((leaf) => leaf.offered !== false).forEach((leaf) => {
        const group = leaf.group || this.t('group.leaves');
        groups.set(group, [...(groups.get(group) ?? []), { value: leaf.type, label: leaf.label }]);
      });

      return [...groups].map(([label, options]) => ({ label, options }));
    },

    // The trace by node: each one's answer and what it read.
    traced() {
      return Object.fromEntries(this.trace.map((step) => [step.id, step]));
    },

    highlighted() {
      return this.trace.map((step) => step.id);
    }
  },

  watch: {
    catalog: {
      handler() {
        this.loadCatalog();
      },
      immediate: true
    }
  },

  methods: {
    t(key, args) {
      return this.trans(`${T}${key}`, args);
    },

    renderIcon(name) {
      return this.app.getServiceOrFail(IconService).icon(name);
    },

    async loadCatalog() {
      this.failed = false;

      try {
        const answer = await fetch(this.app.getServiceOrFail('routing').path('behavior_catalog', { name: this.catalog }), { headers: { Accept: 'application/json' } });
        this.described = answer.ok ? await answer.json() : null;
        this.failed = !answer.ok;
      } catch {
        this.failed = true;
      }
    },

    kindOf(node) {
      return behaviorTreeIsComposite(node) || node.type === BEHAVIOR_SUBTREE ? node.type : 'leaf';
    },

    iconOf(node) {
      return ICONS[this.kindOf(node)];
    },

    // What a node is called: its label, else its type's.
    titleOf(node) {
      if (node.label) {
        return node.label;
      }

      if (node.type === BEHAVIOR_SUBTREE) {
        return node.settings?.tree || this.t('type.subtree');
      }

      return behaviorTreeIsComposite(node) ? this.t(`type.${node.type}`) : this.leafTypes[node.type]?.label ?? node.type;
    },

    // A leaf's settings at a glance, in its fields' order — its own, else
    // their defaults —: each as its field shows it, a choice by its label, a
    // figure with its unit.
    summaryOf(node) {
      if (behaviorTreeIsComposite(node) || node.type === BEHAVIOR_SUBTREE) {
        return '';
      }

      return this.fieldsOf(node.type)
        .map((field) => this.shownValue(field, node.settings?.[field.name] ?? field.value))
        .filter((shown) => shown !== '')
        .join(' · ');
    },

    shownValue(field, value) {
      if (value === null || value === undefined || value === '' || typeof value === 'object') {
        return '';
      }

      const choice = (field.choices ?? []).flatMap((one) => one.options ?? [one]).find((one) => String(one.value) === String(value));

      if (choice) {
        return choice.label;
      }

      return field.suffix ? `${value} ${field.suffix}` : String(value);
    },

    statusOf(id) {
      return this.traced[id]?.status ?? null;
    },

    commit(tree) {
      this.$emit('update:modelValue', behaviorTreeWrite(tree));
    },

    // A node of that type as it starts: a composite holding nothing yet, a leaf
    // with its type's settings.
    nodeOf(type) {
      const id = behaviorTreeNewId(this.tree);

      if (type === BEHAVIOR_SEQUENCE || type === BEHAVIOR_SELECTOR) {
        return { id, type, children: [] };
      }

      if (type === BEHAVIOR_SUBTREE) {
        return { id, type, settings: { tree: this.described?.trees?.[0] ?? '' } };
      }

      return { id, type, settings: { ...(this.leafTypes[type]?.settings ?? {}) } };
    },

    start(type) {
      if (!type) {
        return;
      }

      const root = this.nodeOf(type);
      this.commit({ root });
      this.selection = [root.id];
      this.starting = '';
    },

    addChild(type) {
      if (!type || !this.selected) {
        return;
      }

      const child = this.nodeOf(type);
      this.commit(behaviorTreeAddChild(this.tree, this.selected.id, child));
      this.selection = [child.id];
      this.adding = '';
    },

    update(patch) {
      this.commit(behaviorTreeUpdate(this.tree, this.selected.id, patch));
    },

    updateSetting(key, value) {
      this.update({ settings: { ...(this.selected.settings ?? {}), [key]: value } });
    },

    move(by) {
      this.commit(behaviorTreeMove(this.tree, this.selected.id, by));
    },

    wrap(type) {
      const wrapper = behaviorTreeNewId(this.tree);
      this.commit(behaviorTreeWrap(this.tree, this.selected.id, type, wrapper));
      this.selection = [wrapper];
    },

    unwrap() {
      const child = this.selected.children[0].id;
      this.commit(behaviorTreeUnwrap(this.tree, this.selected.id));
      this.selection = [child];
    },

    remove() {
      const parent = this.selectedPlace.parent;
      this.commit(behaviorTreeRemove(this.tree, this.selected.id));
      this.selection = parent ? [parent] : [];
    },

    addDecorator(type) {
      if (!type) {
        return;
      }

      this.commit(behaviorTreeAddDecorator(this.tree, this.selected.id, { id: behaviorTreeNewId(this.tree), type, settings: { ...(this.leafTypes[type]?.settings ?? {}) } }));
      this.decorating = '';
    },

    updateDecorator(decorator, patch) {
      this.commit(behaviorTreeUpdateDecorator(this.tree, this.selected.id, decorator.id, patch));
    },

    updateDecoratorSetting(decorator, key, value) {
      this.updateDecorator(decorator, { settings: { ...(decorator.settings ?? {}), [key]: value } });
    },

    removeDecorator(decorator) {
      this.commit(behaviorTreeRemoveDecorator(this.tree, this.selected.id, decorator.id));
    },

    // A field of a leaf type as a field definition holds it, its value the
    // node's setting, as a text — what a form's field holds.
    fieldsOf(type) {
      return this.leafTypes[type]?.fields ?? [];
    },

    settingText(settings, key) {
      const value = settings?.[key];

      return value === null || value === undefined ? '' : String(value);
    },

    // A setting as its field holds it: the node's own, else the field's
    // default as the catalog describes it (`value`) — what the node reads.
    fieldText(settings, field) {
      return this.settingText({ [field.name]: settings?.[field.name] ?? field.value }, field.name);
    },

    // The fields of the inspector itself, as definitions.
    textField(name, label) {
      return { type: 'text', name, label };
    },

    switchField(name, label) {
      return { type: 'switch', name, label };
    },

    selectField(name, label, choices) {
      return { type: 'select', name, label, choices };
    }
  }
};
</script>
