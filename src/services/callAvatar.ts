import { isPharmacistModel, type PharmacistModel } from '@/utils/pharmacistAvatar';

const channelName = 'pharmacist-model';

/** Share only the selected asset over the existing call. Speech stays on the audio track. */
export function connectCallAvatar(
  peer: RTCPeerConnection,
  role: 'caller' | 'callee',
  currentModel: () => PharmacistModel,
  receiveModel: (model: PharmacistModel) => void,
) {
  let channel: RTCDataChannel | undefined;
  const send = () => {
    if (role === 'callee' && channel?.readyState === 'open') channel.send(currentModel());
  };
  if (role === 'caller') {
    channel = peer.createDataChannel(channelName);
    channel.onmessage = ({ data }) => {
      if (isPharmacistModel(data)) receiveModel(data);
    };
  } else {
    peer.ondatachannel = ({ channel: incoming }) => {
      if (incoming.label !== channelName || channel) return;
      channel = incoming;
      if (channel.readyState === 'open') send();
      else channel.onopen = send;
    };
  }
  return {
    send,
    close() {
      peer.ondatachannel = null;
      if (channel) {
        channel.onopen = null;
        channel.onmessage = null;
        channel.close();
      }
    },
  };
}
