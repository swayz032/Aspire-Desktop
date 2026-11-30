import React from 'react';
import {Text} from 'react-native';
import {act,render} from '@testing-library/react-native';
import type {Session} from '@supabase/supabase-js';
import {SupabaseProvider,useSupabase} from '@/providers/SupabaseProvider';
import {supabase} from '@/lib/supabase';

let authListener:(event:string,session:Session|null)=>void;
jest.mock('@/lib/supabase',()=>({supabase:{auth:{getSession:jest.fn(async()=>({data:{session:null}})),refreshSession:jest.fn(async()=>({data:{session:null}})),signOut:jest.fn(async()=>({error:null})),onAuthStateChange:jest.fn((listener:typeof authListener)=>{authListener=listener;return {data:{subscription:{unsubscribe:jest.fn()}}};})}}}));
jest.mock('@/lib/supabaseRuntime',()=>({allowDevSupabaseBypass:()=>false}));
const validSession:Session={access_token:'test-token',refresh_token:'test-refresh',expires_in:3600,token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'test-user',aud:'authenticated',created_at:new Date().toISOString(),app_metadata:{},user_metadata:{suite_id:'test-suite'}}};
function Probe(){const {session,signOut}=useSupabase();return <Text onPress={()=>void signOut()}>{session?'signed-in':'signed-out'}</Text>;}
describe('Supabase session stability',()=>{
 beforeEach(()=>{jest.useFakeTimers();jest.clearAllMocks();Object.defineProperty(window,'localStorage',{value:{removeItem:jest.fn()},configurable:true});});
 afterEach(()=>jest.useRealTimers());
 it('retains the latest unexpired session on a transient null auth event after the grace window',async()=>{
  const screen=render(<SupabaseProvider><Probe/></SupabaseProvider>);
  await act(async()=>{});
  act(()=>authListener('SIGNED_IN',validSession));
  expect(screen.getByText('signed-in')).toBeTruthy();
  act(()=>jest.advanceTimersByTime(12000));
  act(()=>authListener('SIGNED_OUT',null));
  expect(screen.getByText('signed-in')).toBeTruthy();
  expect(supabase.auth.refreshSession).not.toHaveBeenCalled();
 });
 it('still clears the session when the owner explicitly signs out',async()=>{
  const screen=render(<SupabaseProvider><Probe/></SupabaseProvider>);
  await act(async()=>{});act(()=>authListener('SIGNED_IN',validSession));
  await act(async()=>{screen.getByText('signed-in').props.onPress();});
  expect(screen.getByText('signed-out')).toBeTruthy();
  expect(supabase.auth.signOut).toHaveBeenCalledWith({scope:'local'});
 });
 it('does not pin an expired session after the grace window',async()=>{
  const screen=render(<SupabaseProvider><Probe/></SupabaseProvider>);
  await act(async()=>{});act(()=>authListener('SIGNED_IN',{...validSession,expires_at:Math.floor(Date.now()/1000)-1}));
  act(()=>jest.advanceTimersByTime(12000));act(()=>authListener('SIGNED_OUT',null));
  expect(screen.getByText('signed-out')).toBeTruthy();
 });
});
