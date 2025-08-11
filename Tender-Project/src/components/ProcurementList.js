import React, { Component } from 'react';

class ProcurementList extends Component {
  constructor(props) {
    super(props);
    this.state = {
      procurements: [],
    };
  }

  async componentDidMount() {
    const { accounts, web3 } = this.props;
    // Here you should interact with the blockchain to get the list of procurements
    // You can use web3 and accounts for this
    // After getting the procurements, you should set them in the state
    // For example:
    // const procurements = await myContract.methods.getProcurements().call();
    // this.setState({ procurements });
  }

  render() {
    return (
      <div className="ProcurementList">
        <h2>List of Procurements</h2>
        {this.state.procurements.length === 0 ? (
          <p>No procurements found</p>
        ) : (
          this.state.procurements.map((procurement, index) => (
            <div key={index}>
              <h3>Procurement {index + 1}</h3>
              <p>{procurement}</p>
            </div>
          ))
        )}
      </div>
    );
  }
}

export default ProcurementList;
