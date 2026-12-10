import React from 'react'
import {Text,Pressable,TextInput,View,StyleSheet,Image} from 'react-native'

import { ThemedText } from '@/components/themed-text'

export default function Register() {
  return (
   <View style={styles.screen}>
    <View style={styles.header}>
      <View style={styles.image}>
        <Image source={require('../../../assets/images/PitchOracle.png' )}
        style={styles.logo}
        resizeMode='contain'/>
      </View>
      <View style={styles.title}>
        PitchOracle
      </View>
    </View>

   </View>
  )
}
const styles=StyleSheet.create({
 screen:{
  flex:1,

 },
 logo:{
  width:50,
  height:50,
 },
 header:{
  display:'flex',
  flexDirection:'row',
  alignItems:'center',

 },
 title:{
  margin:10,
  fontSize:20,
  fontWeight:600,
 }
})
