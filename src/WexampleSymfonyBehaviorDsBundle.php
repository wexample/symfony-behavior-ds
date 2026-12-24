<?php

namespace Wexample\SymfonyBehaviorDs;

use Wexample\SymfonyHelpers\Class\AbstractBundle;
use Wexample\SymfonyHelpers\Helper\BundleHelper;
use Wexample\SymfonyHelpers\Interface\LoaderBundleInterface;

/**
 * The interface of symfony-behavior: a tree of decision drawn on a stage
 * (symfony-stage) and edited there — its nodes added, moved, wrapped, their
 * settings and conditions set —, what a reading of it went through shown on
 * it. Front-end only: the bundle exists so that the loader finds its assets.
 */
class WexampleSymfonyBehaviorDsBundle extends AbstractBundle implements LoaderBundleInterface
{
    public static function getLoaderFrontPaths(): array
    {
        return [
            BundleHelper::getBundleCssAlias(static::class) => __DIR__.'/../assets/',
        ];
    }
}
