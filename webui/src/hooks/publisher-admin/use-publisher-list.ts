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

import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { MainContext } from '../../context';
import { AdminUser as UserRelationships } from '../../extension-registry-types';
import { ErrorResponse } from '../../server-request';
import { handleError as formatError } from '../../utils';

export interface UsePublisherListParams {
    search?: string;
    role?: string;
    pageSize: number;
}

export interface UsePublisherListReturn {
    data: UserRelationships[];
    totalSize: number;
    isLoading: boolean;
    error: string | null;
    hasMore: boolean;
    fetchMore: () => Promise<void>;
    refetch: () => Promise<void>;
    clearError: () => void;
}

/**
 * Loads the admin user list with infinite-scroll pagination.
 * Re-fetches page 0 when `search` or `role` change.
 * `refetch` re-fetches every currently-loaded page in a single request without
 * clearing data or toggling `isLoading`, so the list does not blink and the
 * scroll position is preserved.
 */
export function usePublisherList({ search, role, pageSize }: UsePublisherListParams): UsePublisherListReturn {
    const { service, handleError: reportError } = useContext(MainContext);
    const [data, setData] = useState<UserRelationships[]>([]);
    const [totalSize, setTotalSize] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(false);

    const pageRef = useRef(0);
    const enableLoadMore = useRef(false);
    const inFlightRef = useRef<AbortController | null>(null);

    useEffect(() => {
        const abortController = new AbortController();
        inFlightRef.current?.abort();
        inFlightRef.current = abortController;
        enableLoadMore.current = false;

        (async () => {
            try {
                setIsLoading(true);
                setError(null);
                setHasMore(false);
                pageRef.current = 0;
                const response = await service.admin.getUsers(abortController, {
                    search: search || undefined,
                    role: role || undefined,
                    size: pageSize,
                    page: 0,
                });
                const content = response.content ?? [];
                const total = response.page?.totalElements ?? 0;
                setData(content);
                setTotalSize(total);
                setHasMore(content.length < total);
                enableLoadMore.current = true;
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
    }, [search, role, pageSize, service, reportError]);

    const refetch = useCallback(async () => {
        const abortController = new AbortController();
        inFlightRef.current?.abort();
        inFlightRef.current = abortController;
        const pagesLoaded = pageRef.current + 1;
        enableLoadMore.current = false;
        try {
            const response = await service.admin.getUsers(abortController, {
                search: search || undefined,
                role: role || undefined,
                size: pagesLoaded * pageSize,
                page: 0,
            });
            const content = response.content ?? [];
            const total = response.page?.totalElements ?? 0;
            setData(content);
            setTotalSize(total);
            setHasMore(content.length < total);
        } catch (err) {
            if (!abortController.signal.aborted) {
                reportError(err as Error | Partial<ErrorResponse>);
                setError(formatError(err as Error | Partial<ErrorResponse>));
            }
        } finally {
            if (!abortController.signal.aborted) enableLoadMore.current = true;
        }
    }, [search, role, pageSize, service, reportError]);

    const fetchMore = async () => {
        if (!enableLoadMore.current) return;
        enableLoadMore.current = false;
        const nextPage = ++pageRef.current;
        try {
            const response = await service.admin.getUsers(new AbortController(), {
                search: search || undefined,
                role: role || undefined,
                size: pageSize,
                page: nextPage,
            });
            const content = response.content ?? [];
            const total = response.page?.totalElements ?? 0;
            setData(prev => {
                const updated = [...prev, ...content];
                setHasMore(updated.length < total && content.length > 0);
                return updated;
            });
            setTotalSize(total);
        } catch (err) {
            reportError(err as Error | Partial<ErrorResponse>);
            setError(formatError(err as Error | Partial<ErrorResponse>));
        } finally {
            enableLoadMore.current = true;
        }
    };

    return {
        data,
        totalSize,
        isLoading,
        error,
        hasMore,
        fetchMore,
        refetch,
        clearError: () => setError(null),
    };
}
