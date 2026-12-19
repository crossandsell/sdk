<?php

declare(strict_types=1);

namespace Crossandsell;

final class ApiException extends \RuntimeException
{
    private ?int $retryAfter;

    public function __construct(int $status = 0, ?int $retryAfter = null)
    {
        // Raw transport errors and response bodies may contain credentials.
        parent::__construct('Cross&Sell request failed', $status);
        $this->retryAfter = $retryAfter;
    }

    public function getStatus(): int
    {
        return $this->getCode();
    }

    public function getRetryAfter(): ?int
    {
        return $this->retryAfter;
    }
}
