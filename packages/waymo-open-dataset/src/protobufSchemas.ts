// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

// This Source Code Form is subject to the terms of the Mozilla Public
// License, v2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at http://mozilla.org/MPL/2.0/

/**
 * Waymo Open Dataset Perception protobuf schemas.
 * 
 * These schemas define the structure of the perception data in the Waymo Open Dataset.
 * The perception dataset uses TFRecord format with TFExample protobuf messages.
 */

// Waymo Open Dataset Perception TFExample schema
// Based on: https://waymo.com/open/download/
// The perception dataset contains:
// - camera_images
// - lidar_points
// - object_annotations (3D bounding boxes, tracking)
// - object_annotations_2d (2D bounding boxes)

export const WAYMO_PERCEPTION_TFEXAMPLE_SCHEMA = `syntax = "proto3";

package waymo.open_dataset;

import "google/protobuf/timestamp.proto";

// TFExample message structure for Waymo Open Dataset
message TFExample {
  // Features dictionary
  Features features = 1;
}

// Features is a map from feature name to a Features.FeaturesEntry message
message Features {
  map<string, Feature> feature = 1;
}

// Feature contains the data for a single feature
message Feature {
  oneof kind {
    BytesList bytes_list = 1;
    FloatList float_list = 2;
    Int64List int64_list = 3;
  }
}

// BytesList contains a list of bytes
message BytesList {
  repeated bytes value = 1;
}

// FloatList contains a list of floats
message FloatList {
  repeated float value = 1;
}

// Int64List contains a list of 64-bit integers
message Int64List {
  repeated int64 value = 1;
}

// Frame message containing perception data for a single time step
message Frame {
  // Camera images
  repeated CameraImage camera_images = 1;
  
  // LiDAR point clouds
  repeated PointCloudLaserReturns lidar_points = 2;
  
  // 3D object annotations (detections and tracking)
  repeated ObjectAnnotation object_annotations = 3;
  
  // 2D object annotations (bounding boxes)
  repeated ObjectAnnotation2D object_annotations_2d = 4;
  
  // Frame metadata
  FrameMetadata metadata = 5;
}

// Camera image message
message CameraImage {
  enum CameraName {
    UNKNOWN = 0;
    FRONT = 1;
    FRONT_LEFT = 2;
    FRONT_RIGHT = 3;
    SIDE_LEFT = 4;
    SIDE_RIGHT = 5;
  }
  
  CameraName name = 1;
  bytes image = 2;
  int32 width = 3;
  int32 height = 4;
  
  // Camera calibration
  CameraCalibration calibration = 5;
}

// Camera calibration parameters
message CameraCalibration {
  enum DistortionModel {
    UNKNOWN_DISTORTION = 0;
    RATIONAL_POLYNOMIAL = 1;
    EQUIDISTANT = 2;
  }
  
  DistortionModel distortion_model = 1;
  repeated double distortion_params = 2;
  repeated double intrinsic = 3;
  double extrinsic_translation_x = 4;
  double extrinsic_translation_y = 5;
  double extrinsic_translation_z = 6;
  repeated double extrinsic_rotation = 7;
}

// LiDAR point cloud message
message PointCloudLaserReturns {
  enum LaserName {
    UNKNOWN_LASER = 0;
    VELODYNE_16 = 1;
    VELODYNE_64 = 2;
    OUSTER_OS1_32 = 3;
    OUSTER_OS1_64 = 4;
    OUSTER_OS2_64 = 5;
    LUCID_POINT_32 = 6;
  }
  
  LaserName laser = 1;
  bytes point_cloud = 2;
  
  // Point cloud format: [x, y, z, intensity, return_number, number_of_returns, ring]
  // Each point is 32 bytes (8 floats)
}

// 3D Object annotation message
message ObjectAnnotation {
  enum Type {
    UNKNOWN_TYPE = 0;
    TYPE_VEHICLE = 1;
    TYPE_PEDESTRIAN = 2;
    TYPE_SIGN = 3;
    TYPE_CYCLIST = 4;
  }
  
  enum State {
    UNKNOWN_STATE = 0;
    TYPE_UNSET = 1;
    APPROACHING = 2;
    LEAVING = 3;
    CORNER = 4;
  }
  
  enum Level {
    LEVEL_UNKNOWN = 0;
    LEVEL_1 = 1;
    LEVEL_2 = 2;
    LEVEL_3 = 3;
    LEVEL_4 = 4;
    LEVEL_5 = 5;
  }
  
  int64 id = 1;
  Type type = 2;
  State state = 3;
  Level level = 4;
  
  // Bounding box in 3D
  Box box = 5;
  
  // Velocity in vehicle frame
  Vector3d velocity = 6;
  
  // Tracked ID (for tracking data)
  int64 tracked_id = 7;
  
  // Source of annotation
  enum Source {
    UNKNOWN_SOURCE = 0;
    SOURCE_CAMERA = 1;
    SOURCE_LIDAR = 2;
    SOURCE_FUSION = 3;
  }
  Source source = 8;
}

// 3D Bounding box
message Box {
  double center_x = 1;
  double center_y = 2;
  double center_z = 3;
  double length = 4;
  double width = 5;
  double height = 6;
  double yaw = 7;
}

// 3D Vector
message Vector3d {
  double x = 1;
  double y = 2;
  double z = 3;
}

// 2D Object annotation message
message ObjectAnnotation2D {
  int64 id = 1;
  int32 image_index = 2;
  
  // 2D Bounding box in image coordinates
  BoundingBox2D box_2d = 3;
  
  // 3D Bounding box projection to 2D
  repeated BoundingBox2D box_2d_projected = 4;
}

// 2D Bounding box
message BoundingBox2D {
  double x_min = 1;
  double y_min = 2;
  double x_max = 3;
  double y_max = 4;
}

// Frame metadata
message FrameMetadata {
  // Timestamp in nanoseconds
  int64 timestamp_micros = 1;
  
  // Vehicle pose
  Pose pose = 2;
  
  // Frame index
  int32 frame_index = 3;
  
  // Sensor sync info
  repeated SensorSyncInfo sensor_sync_info = 4;
}

// Vehicle pose
message Pose {
  double translation_x = 1;
  double translation_y = 2;
  double translation_z = 3;
  double rotation_quat_x = 4;
  double rotation_quat_y = 5;
  double rotation_quat_z = 6;
  double rotation_quat_w = 7;
  double timestamp_seconds = 8;
}

// Sensor sync info
message SensorSyncInfo {
  enum SensorType {
    UNKNOWN_SENSOR = 0;
    LIDAR = 1;
    CAMERA = 2;
    RADAR = 3;
  }
  
  SensorType sensor_type = 1;
  int32 sensor_index = 2;
  int64 timestamp_offset_micros = 3;
}
`;

// TFRecord file format schema
export const TFRECORD_SCHEMA = `syntax = "proto3";

package tfrecord;

// TFRecord file format
message TFRecord {
  repeated bytes record = 1;
}

// TFExample is the standard format for Waymo Open Dataset
message TFExample {
  Features features = 1;
}

message Features {
  map<string, Feature> feature = 1;
}

message Feature {
  oneof kind {
    BytesList bytes_list = 1;
    FloatList float_list = 2;
    Int64List int64_list = 3;
  }
}

message BytesList {
  repeated bytes value = 1;
}

message FloatList {
  repeated float value = 1;
}

message Int64List {
  repeated int64 value = 1;
}
`;

// Generate protobuf binary schema (FileDescriptorSet) for the perception data
export function generatePerceptionProtobufSchema(): Uint8Array {
  // This function would generate the protobuf binary schema
  // For now, we return a placeholder that will be populated with the actual schema
  // when the protobufjs library is used to compile the schemas
  
  // The actual implementation would use protobufjs to compile the proto files
  // and generate the FileDescriptorSet
  throw new Error("generatePerceptionProtobufSchema not implemented yet. Use protobufjs to compile the schemas.");
}