<?php

namespace Wexample\SymfonyBehaviorDs\Traits;

use Wexample\SymfonyBehaviorDs\WexampleSymfonyBehaviorDsBundle;
use Wexample\SymfonyHelpers\Traits\BundleClassTrait;

trait SymfonyBehaviorDsBundleClassTrait
{
    use BundleClassTrait;

    public static function getBundleClassName(): string
    {
        return WexampleSymfonyBehaviorDsBundle::class;
    }
}
