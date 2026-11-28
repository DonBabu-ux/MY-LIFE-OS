import RNFS from "react-native-fs";

/**
 * Ensures app-private storage is ready for backups and attachments. It never
 * touches files created by earlier versions and never clears stored data.
 */
export const initFileStorage = async (): Promise<void> => {
  await RNFS.mkdir(`${RNFS.DocumentDirectoryPath}/backups`);
};
