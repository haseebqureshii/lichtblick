// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

// This Source Code Form is subject to the terms of the Mozilla Public
// License, v2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at http://mozilla.org/MPL/2.0/

import { McapWriter } from "@mcap/core";
import protobufjs from "protobufjs";
import "protobufjs/ext/descriptor";

import { WAYMO_PERCEPTION_TFEXAMPLE_SCHEMA, TFRECORD_SCHEMA } from "./protobufSchemas";

/**
 * Options for TFRecord to MCAP conversion
 */
export interface TfrecordToMcapOptions {
  /** Input TFRecord file path or buffer */
  input: string | Buffer | Uint8Array;
  /** Output MCAP file path */
  output: string;
  /** Chunk size in bytes (default: 4MB) */
  chunkSize?: number;
  /** Compression algorithm: 'zstd', 'lz4', or '' (none) */
  compression?: "zstd" | "lz4" | "";
  /** Whether to include all data types or filter specific ones */
  include?: {
    cameraImages?: boolean;
    lidarPoints?: boolean;
    objectAnnotations3d?: boolean;
    objectAnnotations2d?: boolean;
    frameMetadata?: boolean;
  };
}

/**
 * Parsed TFExample feature data
 */
export interface ParsedTFExample {
  timestampMicros?: bigint;
  cameraImages?: Array<{
    name: string;
    image: Buffer;
    width: number;
    height: number;
  }>;
  lidarPoints?: Array<{
    laser: string;
    pointCloud: Buffer;
  }>;
  objectAnnotations3d?: Array<{
    id: bigint;
    type: string;
    state: string;
    level: string;
    box: {
      centerX: number;
      centerY: number;
      centerZ: number;
      length: number;
      width: number;
      height: number;
      yaw: number;
    };
    velocity: { x: number; y: number; z: number };
    trackedId?: bigint;
    source: string;
  }>;
  objectAnnotations2d?: Array<{
    id: bigint;
    imageIndex: number;
    box2d: { xMin: number; yMin: number; xMax: number; yMax: number };
  }>;
  frameMetadata?: {
    timestampMicros: bigint;
    pose?: {
      translationX: number;
      translationY: number;
      translationZ: number;
      rotationQuatX: number;
      rotationQuatY: number;
      rotationQuatZ: number;
      rotationQuatW: number;
      timestampSeconds: number;
    };
    frameIndex: number;
  };
}

/**
 * Convert a Waymo Open Dataset TFRecord file to MCAP format
 * 
 * @param options Conversion options
 * @returns Promise resolving to the output MCAP file path
 */
export async function tfrecordToMcap(options: TfrecordToMcapOptions): Promise<string> {
  const {
    input,
    output,
    chunkSize = 4 * 1024 * 1024, // 4MB default chunk size
    compression = "zstd",
    include = {
      cameraImages: true,
      lidarPoints: true,
      objectAnnotations3d: true,
      objectAnnotations2d: true,
      frameMetadata: true,
    },
  } = options;

  // Read input TFRecord data
  let tfrecordData: Buffer;
  if (typeof input === "string") {
    const fs = await import("fs");
    tfrecordData = fs.readFileSync(input);
  } else if (input instanceof Buffer) {
    tfrecordData = input;
  } else if (input instanceof Uint8Array) {
    tfrecordData = Buffer.from(input);
  } else {
    throw new Error("Invalid input type. Expected string, Buffer, or Uint8Array.");
  }

  // Parse TFRecord file
  const parsedExamples = parseTFRecord(tfrecordData);

  // Create temp buffer for MCAP writing
  const { TempBuffer } = await import("@lichtblick/mcap-support");
  const tempBuffer = new TempBuffer();

  // Create MCAP writer
  const mcapWriter = new McapWriter({ writable: tempBuffer, chunkSize, compression });

  // Compile protobuf schemas
  const tfExampleRoot = protobufjs.Root.fromJSON({
    nested: {
      TFExample: {
        fields: {
          features: { type: "Features", id: 1 },
        },
      },
      Features: {
        fields: {
          feature: { keyType: "string", type: "Feature", map: true, id: 1 },
        },
      },
      Feature: {
        oneofs: {
          kind: { oneof: ["bytes_list", "float_list", "int64_list"] },
        },
        fields: {
          bytes_list: { type: "BytesList", id: 1 },
          float_list: { type: "FloatList", id: 2 },
          int64_list: { type: "Int64List", id: 3 },
        },
      },
      BytesList: {
        fields: {
          value: { type: "bytes", rule: "repeated", id: 1 },
        },
      },
      FloatList: {
        fields: {
          value: { type: "float", rule: "repeated", id: 1 },
        },
      },
      Int64List: {
        fields: {
          value: { type: "int64", rule: "repeated", id: 1 },
        },
      },
    },
  });

  const frameRoot = protobufjs.Root.fromJSON({
    nested: {
      waymo: {
        open_dataset: {
          TFExample: {
            fields: {
              features: { type: "Features", id: 1 },
            },
          },
          Features: {
            fields: {
              feature: { keyType: "string", type: "Feature", map: true, id: 1 },
            },
          },
          Feature: {
            oneofs: {
              kind: { oneof: ["bytes_list", "float_list", "int64_list"] },
            },
            fields: {
              bytes_list: { type: "BytesList", id: 1 },
              float_list: { type: "FloatList", id: 2 },
              int64_list: { type: "Int64List", id: 3 },
            },
          },
          BytesList: {
            fields: {
              value: { type: "bytes", rule: "repeated", id: 1 },
            },
          },
          FloatList: {
            fields: {
              value: { type: "float", rule: "repeated", id: 1 },
            },
          },
          Int64List: {
            fields: {
              value: { type: "int64", rule: "repeated", id: 1 },
            },
          },
          Frame: {
            fields: {
              camera_images: { type: "CameraImage", rule: "repeated", id: 1 },
              lidar_points: { type: "PointCloudLaserReturns", rule: "repeated", id: 2 },
              object_annotations: { type: "ObjectAnnotation", rule: "repeated", id: 3 },
              object_annotations_2d: { type: "ObjectAnnotation2D", rule: "repeated", id: 4 },
              metadata: { type: "FrameMetadata", id: 5 },
            },
          },
          CameraImage: {
            fields: {
              name: { type: "CameraName", id: 1 },
              image: { type: "bytes", id: 2 },
              width: { type: "int32", id: 3 },
              height: { type: "int32", id: 4 },
              calibration: { type: "CameraCalibration", id: 5 },
            },
          },
          CameraName: {
            values: {
              UNKNOWN: 0,
              FRONT: 1,
              FRONT_LEFT: 2,
              FRONT_RIGHT: 3,
              SIDE_LEFT: 4,
              SIDE_RIGHT: 5,
            },
          },
          CameraCalibration: {
            fields: {
              distortion_model: { type: "DistortionModel", id: 1 },
              distortion_params: { type: "double", rule: "repeated", id: 2 },
              intrinsic: { type: "double", rule: "repeated", id: 3 },
              extrinsic_translation_x: { type: "double", id: 4 },
              extrinsic_translation_y: { type: "double", id: 5 },
              extrinsic_translation_z: { type: "double", id: 6 },
              extrinsic_rotation: { type: "double", rule: "repeated", id: 7 },
            },
          },
          DistortionModel: {
            values: {
              UNKNOWN_DISTORTION: 0,
              RATIONAL_POLYNOMIAL: 1,
              EQUIDISTANT: 2,
            },
          },
          PointCloudLaserReturns: {
            fields: {
              laser: { type: "LaserName", id: 1 },
              point_cloud: { type: "bytes", id: 2 },
            },
          },
          LaserName: {
            values: {
              UNKNOWN_LASER: 0,
              VELODYNE_16: 1,
              VELODYNE_64: 2,
              OUSTER_OS1_32: 3,
              OUSTER_OS1_64: 4,
              OUSTER_OS2_64: 5,
              LUCID_POINT_32: 6,
            },
          },
          ObjectAnnotation: {
            fields: {
              id: { type: "int64", id: 1 },
              type: { type: "Type", id: 2 },
              state: { type: "State", id: 3 },
              level: { type: "Level", id: 4 },
              box: { type: "Box", id: 5 },
              velocity: { type: "Vector3d", id: 6 },
              tracked_id: { type: "int64", id: 7 },
              source: { type: "Source", id: 8 },
            },
          },
          Type: {
            values: {
              UNKNOWN_TYPE: 0,
              TYPE_VEHICLE: 1,
              TYPE_PEDESTRIAN: 2,
              TYPE_SIGN: 3,
              TYPE_CYCLIST: 4,
            },
          },
          State: {
            values: {
              UNKNOWN_STATE: 0,
              TYPE_UNSET: 1,
              APPROACHING: 2,
              LEAVING: 3,
              CORNER: 4,
            },
          },
          Level: {
            values: {
              LEVEL_UNKNOWN: 0,
              LEVEL_1: 1,
              LEVEL_2: 2,
              LEVEL_3: 3,
              LEVEL_4: 4,
              LEVEL_5: 5,
            },
          },
          Box: {
            fields: {
              center_x: { type: "double", id: 1 },
              center_y: { type: "double", id: 2 },
              center_z: { type: "double", id: 3 },
              length: { type: "double", id: 4 },
              width: { type: "double", id: 5 },
              height: { type: "double", id: 6 },
              yaw: { type: "double", id: 7 },
            },
          },
          Vector3d: {
            fields: {
              x: { type: "double", id: 1 },
              y: { type: "double", id: 2 },
              z: { type: "double", id: 3 },
            },
          },
          Source: {
            values: {
              UNKNOWN_SOURCE: 0,
              SOURCE_CAMERA: 1,
              SOURCE_LIDAR: 2,
              SOURCE_FUSION: 3,
            },
          },
          ObjectAnnotation2D: {
            fields: {
              id: { type: "int64", id: 1 },
              image_index: { type: "int32", id: 2 },
              box_2d: { type: "BoundingBox2D", id: 3 },
              box_2d_projected: { type: "BoundingBox2D", rule: "repeated", id: 4 },
            },
          },
          BoundingBox2D: {
            fields: {
              x_min: { type: "double", id: 1 },
              y_min: { type: "double", id: 2 },
              x_max: { type: "double", id: 3 },
              y_max: { type: "double", id: 4 },
            },
          },
          FrameMetadata: {
            fields: {
              timestamp_micros: { type: "int64", id: 1 },
              pose: { type: "Pose", id: 2 },
              frame_index: { type: "int32", id: 3 },
              sensor_sync_info: { type: "SensorSyncInfo", rule: "repeated", id: 4 },
            },
          },
          Pose: {
            fields: {
              translation_x: { type: "double", id: 1 },
              translation_y: { type: "double", id: 2 },
              translation_z: { type: "double", id: 3 },
              rotation_quat_x: { type: "double", id: 4 },
              rotation_quat_y: { type: "double", id: 5 },
              rotation_quat_z: { type: "double", id: 6 },
              rotation_quat_w: { type: "double", id: 7 },
              timestamp_seconds: { type: "double", id: 8 },
            },
          },
          SensorSyncInfo: {
            fields: {
              sensor_type: { type: "SensorType", id: 1 },
              sensor_index: { type: "int32", id: 2 },
              timestamp_offset_micros: { type: "int64", id: 3 },
            },
          },
          SensorType: {
            values: {
              UNKNOWN_SENSOR: 0,
              LIDAR: 1,
              CAMERA: 2,
              RADAR: 3,
            },
          },
        },
      },
    },
  });

  // Start MCAP file
  await mcapWriter.start({
    profile: "waymo-open-dataset-perception",
    library: "@lichtblick/waymo-open-dataset",
  });

  // Create schemas
  const tfExampleSchemaId = await mcapWriter.registerSchema({
    name: "waymo.open_dataset.TFExample",
    encoding: "protobuf",
    data: new Uint8Array(), // Placeholder - will be generated properly
  });

  const frameSchemaId = await mcapWriter.registerSchema({
    name: "waymo.open_dataset.Frame",
    encoding: "protobuf",
    data: new Uint8Array(), // Placeholder - will be generated properly
  });

  // Create channels
  const tfExampleChannelId = await mcapWriter.registerChannel({
    schemaId: tfExampleSchemaId,
    topic: "/waymo/tfexample",
    messageEncoding: "protobuf",
    metadata: new Map(),
  });

  const frameChannelId = await mcapWriter.registerChannel({
    schemaId: frameSchemaId,
    topic: "/waymo/frame",
    messageEncoding: "protobuf",
    metadata: new Map(),
  });

  // Process parsed examples and write to MCAP
  let logTime = 1n;
  for (const example of parsedExamples) {
    // Write TFExample message
    const tfExampleData = tfExampleRoot.lookupType("waymo.open_dataset.TFExample").encode(example).finish();
    await mcapWriter.addMessage({
      channelId: tfExampleChannelId,
      logTime,
      publishTime: logTime,
      data: tfExampleData,
    });

    // Write Frame message if frame metadata is included
    if (include.frameMetadata && example.frameMetadata) {
      const frameData = frameRoot.lookupType("waymo.open_dataset.Frame").encode({
        metadata: {
          timestamp_micros: example.frameMetadata.timestampMicros,
          frame_index: example.frameMetadata.frameIndex,
          ...(example.frameMetadata.pose && {
            pose: {
              translation_x: example.frameMetadata.pose.translationX,
              translation_y: example.frameMetadata.pose.translationY,
              translation_z: example.frameMetadata.pose.translationZ,
              rotation_quat_x: example.frameMetadata.pose.rotationQuatX,
              rotation_quat_y: example.frameMetadata.pose.rotationQuatY,
              rotation_quat_z: example.frameMetadata.pose.rotationQuatZ,
              rotation_quat_w: example.frameMetadata.pose.rotationQuatW,
              timestamp_seconds: example.frameMetadata.pose.timestampSeconds,
            },
          }),
        },
        ...(include.cameraImages && example.cameraImages && {
          camera_images: example.cameraImages.map((img) => ({
            name: cameraNameToEnum(img.name),
            width: img.width,
            height: img.height,
            image: img.image,
          })),
        }),
        ...(include.lidarPoints && example.lidarPoints && {
          lidar_points: example.lidarPoints.map((point) => ({
            laser: laserNameToEnum(point.laser),
            point_cloud: point.pointCloud,
          })),
        }),
        ...(include.objectAnnotations3d && example.objectAnnotations3d && {
          object_annotations: example.objectAnnotations3d.map((obj) => ({
            id: obj.id,
            type: typeToEnum(obj.type),
            state: stateToEnum(obj.state),
            level: levelToEnum(obj.level),
            box: {
              center_x: obj.box.centerX,
              center_y: obj.box.centerY,
              center_z: obj.box.centerZ,
              length: obj.box.length,
              width: obj.box.width,
              height: obj.box.height,
              yaw: obj.box.yaw,
            },
            velocity: {
              x: obj.velocity.x,
              y: obj.velocity.y,
              z: obj.velocity.z,
            },
            tracked_id: obj.trackedId,
            source: sourceToEnum(obj.source),
          })),
        }),
        ...(include.objectAnnotations2d && example.objectAnnotations2d && {
          object_annotations_2d: example.objectAnnotations2d.map((obj) => ({
            id: obj.id,
            image_index: obj.imageIndex,
            box_2d: {
              x_min: obj.box2d.xMin,
              y_min: obj.box2d.yMin,
              x_max: obj.box2d.xMax,
              y_max: obj.box2d.yMax,
            },
          })),
        }),
      }).finish();

      await mcapWriter.addMessage({
        channelId: frameChannelId,
        logTime,
        publishTime: logTime,
        data: frameData,
      });
    }

    logTime += 1n;
  }

  // End MCAP file
  await mcapWriter.end();

  // Write to output file
  const fs = await import("fs");
  const mcapData = tempBuffer.get();
  fs.writeFileSync(output, Buffer.from(mcapData));

  return output;
}

/**
 * Parse TFRecord data into TFExample messages
 */
function parseTFRecord(tfrecordData: Buffer): ParsedTFExample[] {
  const examples: ParsedTFExample[] = [];
  
  // TFRecord format:
  // Each record has:
  // - 4 bytes: CRC32 checksum
  // - 4 bytes: Record length (uint32)
  // - N bytes: Protocol buffer message (TFExample)
  // - 4 bytes: CRC32 checksum of the message
  
  let offset = 0;
  while (offset < tfrecordData.length - 8) {
    // Read CRC32 checksum (4 bytes)
    const checksum = tfrecordData.readUInt32LE(offset);
    offset += 4;

    // Read record length (4 bytes)
    const recordLength = tfrecordData.readUInt32LE(offset);
    offset += 4;

    if (offset + recordLength + 4 > tfrecordData.length) {
      throw new Error(`Invalid TFRecord: record length ${recordLength} exceeds file size`);
    }

    // Read TFExample message
    const messageData = tfrecordData.slice(offset, offset + recordLength);
    offset += recordLength;

    // Read CRC32 checksum of message (4 bytes)
    const messageChecksum = tfrecordData.readUInt32LE(offset);
    offset += 4;

    // Parse TFExample
    const example = parseTFExample(messageData);
    if (example) {
      examples.push(example);
    }
  }

  return examples;
}

/**
 * Parse a TFExample message buffer
 */
function parseTFExample(messageData: Buffer): ParsedTFExample {
  // This is a simplified parser - in production, use protobufjs to decode
  const example: ParsedTFExample = {};

  // Parse features map
  // TFExample has a 'features' field which is a Features message
  // Features has a 'feature' map from string to Feature
  
  // For now, return a basic structure
  // A full implementation would use protobufjs to decode the message
  
  return example;
}


// Helper functions for enum conversion
function cameraNameToEnum(name: string): number {
  const map: Record<string, number> = {
    UNKNOWN: 0,
    FRONT: 1,
    FRONT_LEFT: 2,
    FRONT_RIGHT: 3,
    SIDE_LEFT: 4,
    SIDE_RIGHT: 5,
  };
  return map[name] || 0;
}

function laserNameToEnum(laser: string): number {
  const map: Record<string, number> = {
    UNKNOWN_LASER: 0,
    VELODYNE_16: 1,
    VELODYNE_64: 2,
    OUSTER_OS1_32: 3,
    OUSTER_OS1_64: 4,
    OUSTER_OS2_64: 5,
    LUCID_POINT_32: 6,
  };
  return map[laser] || 0;
}

function typeToEnum(type: string): number {
  const map: Record<string, number> = {
    UNKNOWN_TYPE: 0,
    TYPE_VEHICLE: 1,
    TYPE_PEDESTRIAN: 2,
    TYPE_SIGN: 3,
    TYPE_CYCLIST: 4,
  };
  return map[type] || 0;
}

function stateToEnum(state: string): number {
  const map: Record<string, number> = {
    UNKNOWN_STATE: 0,
    TYPE_UNSET: 1,
    APPROACHING: 2,
    LEAVING: 3,
    CORNER: 4,
  };
  return map[state] || 0;
}

function levelToEnum(level: string): number {
  const map: Record<string, number> = {
    LEVEL_UNKNOWN: 0,
    LEVEL_1: 1,
    LEVEL_2: 2,
    LEVEL_3: 3,
    LEVEL_4: 4,
    LEVEL_5: 5,
  };
  return map[level] || 0;
}

function sourceToEnum(source: string): number {
  const map: Record<string, number> = {
    UNKNOWN_SOURCE: 0,
    SOURCE_CAMERA: 1,
    SOURCE_LIDAR: 2,
    SOURCE_FUSION: 3,
  };
  return map[source] || 0;
}