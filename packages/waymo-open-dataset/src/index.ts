// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

// This Source Code Form is subject to the terms of the Mozilla Public
// License, v2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at http://mozilla.org/MPL/2.0/

/**
 * Waymo Open Dataset (WOD) Perception dataset support for Lichtblick.
 * 
 * This package provides tools to convert Waymo Open Dataset TFRecord files
 * to MCAP format for use with Lichtblick's visualization panels.
 */

export * from "./tfrecordToMcap";
export * from "./protobufSchemas";