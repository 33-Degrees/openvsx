/********************************************************************************
 * Copyright (c) 2026 Contributors to the Eclipse Foundation.
 *
 * See the NOTICE file(s) distributed with this work for additional
 * information regarding copyright ownership.
 *
 * This program and the accompanying materials are made available under the
 * terms of the Eclipse Public License 2.0 which is available at
 * https://www.eclipse.org/legal/epl-2.0.
 *
 * SPDX-License-Identifier: EPL-2.0
 *****************************************************************************/

import { useContext, useEffect, useState } from 'react';
import { MainContext } from '../../context';
import { PublisherInfo } from '../../extension-registry-types';
import { ErrorResponse } from '../../server-request';
import { handleError as formatError } from '../../utils';

export interface UsePublisherInfoParams {
    provider: string | undefined;
    loginName: string;
}

export interface UsePublisherInfoReturn {
    data: PublisherInfo | undefined;
    isLoading: boolean;
    error: string | null;
    clearError: () => void;
}

/**
 * Fetches admin publisher details.
 */
export function usePublisherInfo({ provider, loginName }: UsePublisherInfoParams): UsePublisherInfoReturn {
    const { service, handleError: reportError } = useContext(MainContext);
    const [data, setData] = useState<PublisherInfo | undefined>();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!provider) return;
        const abortController = new AbortController();
        (async () => {
            try {
                setIsLoading(true);
                setError(null);
                const info = await service.admin.getPublisherInfo(abortController, provider, loginName);
                setData(info);
            } catch (err) {
                if (!abortController.signal.aborted) {
                    reportError(err as Error | Partial<ErrorResponse>);
                    setError(formatError(err as Error | Partial<ErrorResponse>));
                }
            } finally {
                if (!abortController.signal.aborted) setIsLoading(false);
            }
        })();
        return () => abortController.abort();
    }, [service, reportError, provider, loginName]);

    return { data, isLoading, error, clearError: () => setError(null) };
}
