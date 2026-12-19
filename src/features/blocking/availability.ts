import { isRunningInExpoGo } from 'expo'
import { Platform } from 'react-native'

export const nativeBlocking = Platform.OS === 'android' && !isRunningInExpoGo()
